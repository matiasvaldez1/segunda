import { expect, GIG, test } from './app';

test('agenda vacía, sin conexión y con error', async ({ app }) => {
  await app.start();
  await app.condition('Agenda vacía');
  await app.open('/');
  await expect(app.text('Todavía no hay fechas')).toBeVisible();

  await app.condition('Sin conexión');
  await app.open('/');
  await expect(app.text(/Mostramos lo último guardado/)).toBeVisible();
  await app.id(`gig-${GIG}`).click();
  await app.button('Busco segunda').click();
  await expect(app.text(/Sin conexión\. Probá/)).toBeVisible();
  await app.wait(500);
  expect((await app.saved()).plans).toEqual([]);

  await app.condition('Error del servicio');
  await app.open('/');
  await expect(app.text('No pudimos cargar las fechas')).toBeVisible();
  await app.button('Reintentar').click();
  await app.wait(1000);
  await expect(app.id(`gig-${GIG}`)).toBeVisible();
});

test('un cambio de horario pide confirmar y una cancelación cierra la búsqueda', async ({ app }) => {
  await app.start();
  await app.confirmPlan();
  const plan = app.page.url();
  await app.open('/prueba');
  await app.button('Correr una hora').click();
  await app.open('/');
  await expect(app.id(`gig-${GIG}`)).toHaveAccessibleName(/21\sh\. Cambió el horario/);
  await app.open('/planes');
  await app.button(/^Fin del Mundo\..*Confirmar si seguís$/).click();
  await app.button('Sigo en el plan').click();
  await expect(app.text('Plan confirmado')).toBeVisible();

  await app.open('/prueba');
  await app.button('Cancelar fecha').click();
  await app.open(plan);
  await expect(app.text('Se canceló la fecha')).toBeVisible();
  await app.button('Abrir chat').click();
  await app.button('Entendido, abrir el chat').click();
  await expect(app.text('Se canceló la fecha.')).toBeVisible();
});

test('recargar conserva el estado y empezar de cero lo borra', async ({ app }) => {
  await app.start();
  await app.openChat();
  await app.send('Nos vemos ahí');
  await app.wait(5000);
  await app.reload();
  await expect(app.text('Nos vemos ahí')).toBeVisible();
  await app.open('/prueba');
  await app.button('Empezar de cero').click();
  await app.id('confirm-accept').click();
  await expect(app.text('Encontrá con quién ir')).toBeVisible();
  await app.wait(500);
  expect(await app.saved()).toMatchObject({ onboarding: 'pending', profile: null, plans: [], chats: [] });
  await app.reload();
  await expect(app.text('Encontrá con quién ir')).toBeVisible();
});

test('siempre oscura, sin desborde y con blancos de 44', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  const [plan] = (await app.saved()).plans;
  const paths = [
    '/', '/planes', '/chats', '/perfil', `/fecha/${GIG}`, `/plan/${plan.id}`, `/chat/${plan.chatId}`,
    '/sumar', '/sumar/lugar', '/sumar/mapa', '/seguridad', '/prueba', '/perfil/editar', `/reportar?kind=plan&planId=${plan.id}`,
  ];
  for (const path of paths) {
    await app.open(path);
    await app.wait(500);
    await expect(page.getByRole('button').filter({ visible: true }).first()).toBeVisible();
    const found = await page.evaluate(() => ({
      background: getComputedStyle(document.body).backgroundColor,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      small: [...document.querySelectorAll('[role=button],[role=radio],[role=checkbox],[role=tab],input,textarea')]
        .map((node) => ({
          name: node.getAttribute('aria-label') ?? node.textContent,
          box: node.getBoundingClientRect(),
          // Los chips miden 36 y suman 8 de hitSlop, que en web no se refleja en la caja.
          min: /radio|checkbox/.test(node.getAttribute('role') ?? '') ? 35.5 : 43.5,
        }))
        .filter(({ box, min }) => box.width > 0 && (box.height < min || box.width < 43.5))
        .map(({ name }) => name),
    }));
    expect(found, path).toEqual({ background: 'rgb(16, 17, 16)', overflow: false, small: [] });
  }
});
