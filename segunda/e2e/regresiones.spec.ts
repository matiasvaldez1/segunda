import { expect, GIG, GIG_DAY, test } from './app';

for (const action of ['cancelar', 'retirar'] as const) {
  test(`${action} cuando el plan se confirmó con la hoja abierta lo dice y deja salir`, async ({ app }) => {
    await app.start();
    await app.search();
    await app.wait(4000);
    await app.button('Ver propuesta').click();
    await app.button('Aceptar').click();
    if (action === 'cancelar') {
      await app.button('Más opciones').click();
      await app.button('Cancelar búsqueda').click();
    } else await app.button('Retirar mi respuesta').click();
    await expect(app.id('confirm-accept')).toBeVisible();
    await app.wait(12_000);
    await app.id('confirm-accept').click();
    await expect(app.text('El plan ya se confirmó')).toBeVisible();
    await expect(app.page.getByText('Cancelaste la búsqueda.')).toHaveCount(0);
    await app.id('confirm-accept').click();
    await expect(app.text('Saliste del plan.')).toBeVisible();
    await app.wait(500);
    expect((await app.saved()).plans).toMatchObject([{ status: 'ended', endReason: 'left' }]);
  });
}

test('editar perfil: descartar sale sin guardar, seguir editando conserva', async ({ app, page }) => {
  await app.start();
  await app.tab(/Perfil/).click();
  await app.button('Editar').click();
  await app.field('Alias').fill('otro alias');
  await app.button('Volver').click();
  await app.id('confirm-cancel').click();
  await expect(app.field('Alias')).toHaveValue('otro alias');
  await app.wait(1000);
  await app.button('Volver').click();
  await app.id('confirm-accept').click();
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(app.text('vinilo rayado')).toBeVisible();
  await expect(app.text('¿Descartar los cambios?')).toBeHidden();
});

test('si falla la lectura no se borra nada; si está dañado, se avisa', async ({ app, page }) => {
  await app.start();
  await app.wait(1000);
  const before = await page.evaluate(() => localStorage.getItem('segunda:state'));
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    let failures = 2;
    Storage.prototype.getItem = function (key) {
      if (key === 'segunda:state' && !sessionStorage.getItem('ya') && failures-- > 0) throw new Error('ocupado');
      return read.call(this, key);
    };
  });
  await page.reload();
  await expect(app.text('No pudimos leer tus datos')).toBeVisible();
  await app.button('Reintentar').click();
  await app.tab(/Perfil/).click();
  await expect(app.text('vinilo rayado')).toBeVisible();
  await app.wait(1000);
  expect(await page.evaluate(() => localStorage.getItem('segunda:state'))).toBe(before);

  await page.evaluate(() => {
    sessionStorage.setItem('ya', '1');
  });
  // Al salir la app guarda, así que se daña recién al volver a abrir.
  await page.addInitScript(() => localStorage.setItem('segunda:state', '{roto'));
  await page.goto('/');
  await expect(app.text('Tus datos guardados estaban dañados')).toBeVisible();
  await expect(app.text(/personas bloqueadas ya no están/)).toBeVisible();
  await app.button('Entendido').click();
  await expect(app.text('Encontrá con quién ir')).toBeVisible();
});

test('recargar a mitad del alta conserva lo cargado', async ({ app, page }) => {
  await page.goto('/');
  await app.checkbox(/18 años/).click();
  await app.radio('25 a 34').click();
  await app.button('Seguir').click();
  await app.field('Alias').fill('a medias');
  await app.reload();
  await expect(app.text('2 de 4')).toBeVisible();
  await expect(app.field('Alias')).toHaveValue('a medias');
});

test('reportar sin motivo muestra el error y las opciones, también desde el final', async ({ app }) => {
  await app.start();
  await app.openChat();
  await app.button('Opciones del chat').click();
  await app.button('Reportar').click();
  await app.field(/Detalle/).fill('algo');
  await app.button('Guardar reporte').click();
  await expect(app.text('Elegí un motivo.')).toBeInViewport({ ratio: 1 });
  await expect(app.radio('Acoso o insistencia')).toBeInViewport({ ratio: 1 });
});

test('reportar por enlace no muestra a personas ajenas ni destinos que no existen', async ({ app, page }) => {
  await app.start();
  for (const query of ['kind=person&personId=p-garua', 'kind=plan&planId=nope', 'kind=message&messageId=m9', 'kind=gig&gigId=zzz']) {
    await app.open(`/reportar?${query}`);
    await expect(app.text('No encontramos qué reportar')).toBeVisible();
    await expect(page.getByText('garúa')).toHaveCount(0);
  }
});

test('un doble toque no acciona el botón que aparece en el mismo lugar', async ({ app, page }) => {
  const twice = async (name: string) => {
    await app.button(name).waitFor();
    await app.settle();
    const box = (await app.button(name).boundingBox())!;
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 40 });
  };
  await page.goto('/');
  await app.checkbox(/18 años/).click();
  await app.radio('25 a 34').click();
  await app.button('Seguir').click();
  await app.field('Alias').fill('doble');
  await app.radio('Vinilo').click();
  await app.button('Seguir').click();
  await app.field('Bandas').fill('Boris');
  await app.checkbox('Shoegaze').click();
  await app.radio('Una o dos veces por mes').click();
  await twice('Seguir');
  await expect(app.text('4 de 4')).toBeVisible();
  await app.settle();
  expect((await app.saved()).profile).toBeNull();
  await app.button('Crear perfil').click();

  await app.search();
  await app.wait(4000);
  await app.button('Ver propuesta').click();
  await twice('Aceptar');
  await expect(app.text('Esperando respuestas')).toBeVisible();
  await expect(app.id('confirm-accept')).toHaveCount(0);

  const [plan] = (await app.saved()).plans;
  await app.open(`/reportar?kind=plan&planId=${plan.id}`);
  await app.radio('Acoso o insistencia').click();
  await twice('Guardar reporte');
  await expect(app.text('Reporte guardado')).toBeVisible();
});

test('dos toques seguidos abren y vuelven una sola vez', async ({ app, page }) => {
  await app.start();
  const twice = (testId: string) => page.evaluate((id) => {
    const node = document.querySelector<HTMLElement>(id)!;
    node.click();
    node.click();
  }, testId);
  await twice(`[data-testid="gig-${GIG}"]`);
  await expect(app.button('Busco segunda')).toBeVisible();
  await app.button('Volver').click();
  await expect(page).toHaveURL(/\/$/);
  await app.tab(/Perfil/).click();
  await app.button('Seguridad').click();
  await expect(app.text('Antes de ir')).toBeVisible();
  await app.wait(1000);
  await app.button('Volver').evaluate((node: HTMLElement) => {
    node.click();
    node.click();
  });
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(app.button('Editar')).toBeVisible();
});

test('el aviso de propuesta no aparece si ya se está mirando esa búsqueda', async ({ app, page }) => {
  await app.start();
  // El reloj simulado también corre solo: en una máquina lenta la propuesta llegaría antes de abrir el plan.
  await page.clock.pauseAt(new Date('2026-12-28T10:01:00-03:00'));
  await app.search();
  await app.wait(500);
  const [plan] = (await app.saved()).plans;
  await app.open(`/plan/${plan.id}`);
  await expect(app.text('Buscando segunda')).toBeVisible();
  await app.wait(6000);
  await expect(app.button('Ver propuesta')).toBeVisible();
  await expect(page.getByText('Tenés una propuesta.', { exact: true })).toHaveCount(0);
});

test('bloquear desde un chat archivado también saca la ficha del plan', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.wait(1000);
  const [plan] = (await app.saved()).plans;
  await page.clock.setSystemTime(new Date('2027-01-11T12:00:00-03:00'));
  await app.open(`/chat/${plan.chatId}`);
  await expect(app.text(/Chat archivado/)).toBeVisible();
  await app.button('Opciones del chat').click();
  const row = app.button(/Reportar o bloquear$/);
  const alias = (await row.getAttribute('aria-label'))!.split('. ')[0]!;
  await row.click();
  await app.button(/^Bloquear/).click();
  await app.id('confirm-accept').click();
  await app.id('confirm-cancel').click();
  await app.open(`/plan/${plan.id}`);
  await expect(app.text('Ya pasó')).toBeVisible();
  await expect(page.getByText(alias, { exact: true })).toHaveCount(0);
});

test('editar perfil: sumar una banda no marca ningún error', async ({ app, page }) => {
  await app.start();
  await app.tab(/Perfil/).click();
  await app.button('Editar').click();
  await app.field('Bandas').fill('Beach House');
  await app.button('Sumar').click();
  await expect(app.button('Sacar Beach House')).toBeVisible();
  await expect(page.getByText('Revisá los campos marcados.')).toHaveCount(0);
  await app.field('Alias').fill('...');
  await app.button('Guardar').click();
  await expect(app.text('Usá al menos una letra o un número.')).toBeVisible();
  await expect(app.text('Revisá los campos marcados.')).toBeVisible();
});

test('salir del plan recién confirmado, sin cambiar de pantalla, lo dice', async ({ app }) => {
  await app.start();
  await app.confirmPlan();
  await app.button('Salir del plan').click();
  await app.id('confirm-accept').click();
  await expect(app.text('Saliste del plan.')).toBeVisible();
  await expect(app.text('¿Con quién querés ir?')).toBeVisible();
});

test('solo mirar fechas lleva a las fechas aunque el alta venga de una búsqueda', async ({ app, page }) => {
  await app.skip();
  await app.tab(/Mis planes/).click();
  await app.open(`/buscar/${GIG}`);
  await app.button('Buscar segunda').click();
  await app.button('Solo mirar fechas').click();
  await expect(app.id('agenda-scroll')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('buscar para dos fechas de la misma noche avisa y deja seguir', async ({ app, page }) => {
  await app.start();
  await app.confirmPlan();
  await app.wait(1000);
  await app.open(`/fecha/turno-noche-${GIG_DAY}`);
  await app.button('Busco segunda').click();
  await expect(app.text(/Tenés un plan para Fin del Mundo/)).toBeVisible();
  await app.id('confirm-cancel').click();
  await expect(page).toHaveURL(/\/fecha\/turno-noche/);
  await app.open(`/buscar/turno-noche-${GIG_DAY}`);
  await app.button('Buscar segunda').click();
  await app.id('confirm-accept').click();
  await expect(app.text('Buscando segunda')).toBeVisible();
  await app.wait(5000);
  const { plans } = await app.saved();
  expect(plans[1].status).toBe('proposed');
  expect(plans[1].proposal.personIds.filter((id: string) => plans[0].memberIds.includes(id))).toEqual([]);
});

test('un reporte a medio escribir pregunta antes de perderse', async ({ app, page }) => {
  await app.start();
  await app.open(`/fecha/${GIG}`);
  await app.button('Reportar esta fecha').click();
  await app.button('Volver').click();
  await expect(app.button('Busco segunda')).toBeVisible();
  await app.button('Reportar esta fecha').click();
  await app.radio(/falsa/).click();
  await app.field(/Detalle/).fill('No existe');
  await app.button('Volver').click();
  await expect(app.text('¿Descartar el reporte?')).toBeVisible();
  await app.id('confirm-cancel').click();
  await expect(app.field(/Detalle/)).toHaveValue('No existe');
  const asked = page.waitForEvent('dialog');
  const reload = page.evaluate(() => location.reload()).catch(() => undefined);
  const dialog = await asked;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await reload;
  await app.button('Guardar reporte').click();
  await app.button('Listo').click();
  await expect(app.button('Busco segunda')).toBeVisible();
  await app.wait(500);
  expect((await app.saved()).reports).toMatchObject([{ text: 'No existe' }]);
});
