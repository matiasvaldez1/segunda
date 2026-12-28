import { STORAGE_KEY, type Storage } from '@/store/persistence';
import { NOW, confirmed, draft, gigId, memoryStorage, phone, plan, search, setup } from './helpers';

beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());

/** Un navegador donde cada pestaña lee una copia atrasada: ve lo que guardó otra recién cuando le llega, con `deliver()`. */
function browser() {
  const disk = memoryStorage();
  const tabs: { view: string | null; at: number; listener: ((text: string) => void) | null }[] = [];
  const events: { to: (typeof tabs)[number]; text: string; at: number }[] = [];
  let writes = 0;
  const open = (): Storage & { close: () => void } => {
    const tab: (typeof tabs)[number] = { view: disk.data[STORAGE_KEY] ?? null, at: writes, listener: null };
    tabs.push(tab);
    return {
      ...disk,
      close: () => void (tab.listener = null),
      shared: {
        read: () => tab.view,
        write(text) {
          writes += 1;
          disk.data[STORAGE_KEY] = text;
          Object.assign(tab, { view: text, at: writes });
          events.push(...tabs.filter((t) => t !== tab).map((to) => ({ to, text, at: writes })));
        },
        subscribe(listener) {
          tab.listener = listener;
          return () => void (tab.listener = null);
        },
      },
    };
  };
  const deliver = () => {
    for (let i = 0; events.length > 0; i++) {
      if (i > 200) throw new Error('las pestañas no dejan de avisarse');
      const [{ to, text, at }] = events.splice(0, 1) as [(typeof events)[number]];
      if (at > to.at) Object.assign(to, { view: text, at });
      to.listener?.(text);
    }
  };
  return { open, deliver, writes: () => writes, saved: () => JSON.parse(disk.data[STORAGE_KEY]!).state };
}

async function twoTabs() {
  const web = browser();
  const storageA = web.open();
  const a = await setup({ storage: storageA });
  const { planId, chatId } = confirmed(a);
  await a.flush();
  web.deliver();
  const b = await setup({ storage: web.open(), withProfile: false });
  const personId = plan(a, planId).memberIds[0]!;
  return { web, a, b, planId, chatId, personId, closeA: () => { storageA.close(); a.destroy(); } };
}

test('si otra pestaña guarda con una versión más nueva, esta no la pisa', async () => {
  const { web, a, b } = await twoTabs();
  const newer = JSON.stringify({ version: 99, state: { deOtraForma: true } });
  const other = web.open();
  other.shared!.write(newer);
  // Todavía no le llegó el aviso y ya tiene algo por guardar.
  a.actions.toggleSaved(gigId());
  web.deliver();
  expect(a.getStartup()).toBe('newer');
  expect(b.getStartup()).toBe('newer');
  b.actions.toggleSaved(gigId());
  jest.advanceTimersByTime(60_000);
  expect(await a.flush()).toBe(true);
  expect(await b.flush()).toBe(true);
  expect(other.shared!.read()).toBe(newer);
});

test('una fecha borrada en una pestaña no vuelve desde la otra', async () => {
  const web = browser();
  const a = await setup({ storage: web.open() });
  a.actions.updateDraft(draft());
  const sent = a.actions.submitGig();
  if (sent.status !== 'submitted') throw new Error(sent.status);
  await a.flush();
  web.deliver();
  const b = await setup({ storage: web.open(), withProfile: false });
  a.actions.withdrawGig(sent.gigId);
  b.actions.toggleSaved(gigId());
  await Promise.all([a.flush(), b.flush()]);
  web.deliver();
  await Promise.all([a.flush(), b.flush()]);
  web.deliver();
  expect(web.saved().ownGigs).toEqual([]);
  expect(web.saved().savedGigIds).toEqual([gigId()]);
});

const blockAndReport = ({ a, personId, planId }: Awaited<ReturnType<typeof twoTabs>>) => {
  a.actions.blockPerson(personId);
  a.actions.submitReport({ kind: 'person', personId, planId }, 'acoso', 'insistió');
};

test('lo hecho en una pestaña aparece en la otra, y guardar ahí no lo borra', async () => {
  const tabs = await twoTabs();
  const { web, a, b, chatId, personId, closeA } = tabs;
  a.actions.sendMessage(chatId, 'llego tarde');
  blockAndReport(tabs);
  closeA();
  web.deliver();
  expect(b.getState()).toMatchObject({ blockedIds: [personId], reports: [{ text: 'insistió' }] });
  b.actions.toggleSaved(gigId());
  await b.flush();
  expect(web.saved()).toMatchObject({ blockedIds: [personId], reports: [{ text: 'insistió' }], savedGigIds: [gigId()] });
  expect(web.saved().chats[0].messages).toContainEqual(expect.objectContaining({ text: 'llego tarde' }));
});

test('un bloqueo y un reporte se guardan en el momento', async () => {
  const tabs = await twoTabs();
  blockAndReport(tabs);
  expect(tabs.web.saved()).toMatchObject({ blockedIds: [tabs.personId], reports: [{ text: 'insistió' }] });
});

test('si las dos guardan a la vez, cada una repone lo suyo y no se duplica nada', async () => {
  const tabs = await twoTabs();
  const { web, a, b, chatId, personId } = tabs;
  a.actions.sendMessage(chatId, 'llego tarde');
  blockAndReport(tabs);
  b.actions.toggleSaved(gigId());
  await b.flush();
  expect(web.saved().blockedIds).toEqual([]);
  web.deliver();
  for (const state of [web.saved(), a.getState(), b.getState()]) {
    expect(state).toMatchObject({ blockedIds: [personId], savedGigIds: [gigId()] });
    expect(state.reports).toHaveLength(1);
    expect(state.chats[0].messages.filter((m: { text: string }) => m.text === 'llego tarde')).toHaveLength(1);
  }
});

test('si además la primera se cierra antes de enterarse, la otra igual conserva el bloqueo', async () => {
  const tabs = await twoTabs();
  const { web, b, personId, closeA } = tabs;
  blockAndReport(tabs);
  b.actions.toggleSaved(gigId());
  await b.flush();
  closeA();
  web.deliver();
  expect(web.saved()).toMatchObject({ blockedIds: [personId], reports: [{ text: 'insistió' }], savedGigIds: [gigId()] });
});

test('una tercera pestaña repone el bloqueo de una que ya se cerró', async () => {
  const tabs = await twoTabs();
  const { web, b, personId, closeA } = tabs;
  const late = web.open();
  const c = await setup({ storage: late, withProfile: false });
  blockAndReport(tabs);
  closeA();
  // B guarda sin haberse enterado, y C se entera de las dos cosas en orden.
  b.actions.toggleSaved(gigId());
  await b.flush();
  b.destroy();
  web.deliver();
  expect(web.saved()).toMatchObject({ blockedIds: [personId], reports: [{ text: 'insistió' }] });
  expect(c.getState().blockedIds).toEqual([personId]);
});

test('desbloquear y empezar de cero no se deshacen desde la otra pestaña', async () => {
  const tabs = await twoTabs();
  const { web, a, b, personId } = tabs;
  blockAndReport(tabs);
  web.deliver();
  a.actions.unblockPerson(personId);
  await a.flush();
  web.deliver();
  b.actions.toggleSaved(gigId());
  await b.flush();
  expect(web.saved().blockedIds).toEqual([]);
  web.deliver();
  await a.actions.reset();
  web.deliver();
  await b.flush();
  expect(web.saved()).toMatchObject({ profile: null, savedGigIds: [], reports: [] });
  expect(b.getState().profile).toBeNull();
});

test.each(['desbloquear', 'empezar de cero'])('después de hacer lo mismo a la vez en dos pestañas, %s vale', async (what) => {
  const { web, a, b, personId } = await twoTabs();
  a.actions.blockPerson(personId);
  web.deliver();
  a.actions.toggleSaved(gigId(), true);
  b.actions.toggleSaved(gigId(), true);
  await Promise.all([a.flush(), b.flush()]);
  web.deliver();
  const c = await setup({ storage: web.open(), withProfile: false });
  if (what === 'desbloquear') c.actions.unblockPerson(personId);
  else await c.actions.reset();
  await c.flush();
  web.deliver();
  expect(web.saved().blockedIds).toEqual([]);
  expect(a.getState().blockedIds).toEqual([]);
});

test('si las dos cambian lo mismo a la vez, terminan iguales', async () => {
  const { web, a, b } = await twoTabs();
  a.actions.updateDraft({ name: 'una' });
  b.actions.updateDraft({ name: 'otra' });
  await Promise.all([a.flush(), b.flush()]);
  web.deliver();
  expect(a.getState().draft.name).toBe(web.saved().draft.name);
  expect(b.getState().draft.name).toBe(web.saved().draft.name);
});

test('pasar a segundo plano sin cambios no guarda nada', async () => {
  const { web, b } = await twoTabs();
  const before = web.writes();
  await b.flush();
  expect(web.writes()).toBe(before);
});

test('una búsqueda abierta en dos pestañas avanza igual y no se pisan sin fin', async () => {
  const web = browser();
  const a = await setup({ storage: web.open() });
  const id = search(a);
  await a.flush();
  web.deliver();
  const b = await setup({ storage: web.open(), withProfile: false });
  for (let i = 0; i < 10; i++) {
    jest.advanceTimersByTime(1000);
    web.deliver();
  }
  expect(plan(a, id).status).toBe('proposed');
  expect(b.actions.acceptProposal(id)).toEqual({ ok: true });
  for (let i = 0; i < 12; i++) {
    jest.advanceTimersByTime(1000);
    web.deliver();
  }
  expect(plan(a, id).status).toBe('confirmed');
  expect(a.getState().chats).toEqual(b.getState().chats);
  expect(web.writes()).toBeLessThan(25);
});

test('lo que guarda una pestaña con la versión anterior de la app no borra bloqueos ni reportes', async () => {
  const tabs = await twoTabs();
  const { web, a, personId } = tabs;
  const old = web.open();
  const before = JSON.stringify({ version: 2, state: web.saved() });
  blockAndReport(tabs);
  old.shared!.write(before);
  web.deliver();
  expect(a.getState().blockedIds).toEqual([personId]);
  expect(web.saved()).toMatchObject({ blockedIds: [personId], reports: [{ text: 'insistió' }] });
});

test('si otra pestaña deja algo ilegible, se conserva lo que hay', async () => {
  const tabs = await twoTabs();
  tabs.web.open().shared!.write('{roto');
  tabs.web.deliver();
  expect(tabs.a.getState().profile).not.toBeNull();
  blockAndReport(tabs);
  expect(tabs.web.saved().blockedIds).toEqual([tabs.personId]);
});

test('el corte de una pestaña no pasa a la otra, y lo hecho sin internet se repite como estaba', async () => {
  const web = browser();
  const connection = phone();
  const a = await setup({ storage: web.open(), connection });
  const { chatId } = confirmed(a);
  await a.flush();
  web.deliver();
  const b = await setup({ storage: web.open(), withProfile: false });
  connection.cut(true);
  a.actions.sendMessage(chatId, 'estoy en la puerta');
  b.actions.toggleSaved(gigId());
  await a.flush();
  await b.flush();
  connection.cut(false);
  web.deliver();
  await Promise.all([a.flush(), b.flush()]);
  web.deliver();
  for (const state of [web.saved(), a.getState(), b.getState()]) {
    expect(state).toMatchObject({ network: 'normal', savedGigIds: [gigId()] });
    expect(state.chats[0].messages.filter((m: { status: string }) => m.status === 'pending')).toHaveLength(1);
  }
});

test('sin internet, lo que llega de otra pestaña no reconecta ni hace que se avisen sin fin', async () => {
  const web = browser();
  const connection = phone(true);
  const a = await setup({ storage: web.open(), connection });
  await a.flush();
  web.deliver();
  const b = await setup({ storage: web.open(), withProfile: false, connection });
  b.actions.setNetwork('error');
  await b.flush();
  web.deliver();
  expect(web.saved().network).toBe('error');
  expect(a.getState()).toMatchObject({ network: 'offline', chosenNetwork: 'error' });
  connection.cut(false);
  await Promise.all([a.flush(), b.flush()]);
  web.deliver();
  expect(a.getState().network).toBe('error');
  expect(b.getState().network).toBe('error');
});

test('un reporte en cola que sale al abrir o en otra pestaña queda guardado así', async () => {
  const web = browser();
  const offline = phone(true);
  const a = await setup({ storage: web.open(), connection: offline });
  a.actions.submitReport({ kind: 'gig', gigId: gigId() }, 'otro');
  await a.flush();
  web.deliver();
  expect(web.saved().reports).toMatchObject([{ status: 'queued' }]);
  const b = await setup({ storage: web.open(), withProfile: false, connection: phone() });
  await b.flush();
  expect(web.saved().reports).toMatchObject([{ status: 'recorded' }]);

  a.actions.submitReport({ kind: 'gig', gigId: gigId() }, 'otro', 'otra vez');
  await a.flush();
  web.deliver();
  expect(web.saved().reports).toMatchObject([{ status: 'recorded' }, { status: 'recorded' }]);
});
