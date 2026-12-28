import { expect, test } from './app';

test('el chat deja pasar modismos, frena agresiones y enlaces, y retiene amenazas', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.send('Boludo, qué temón. Llego 19:30 a la puerta');
  await expect(app.id('composer')).toHaveValue('');
  await expect(app.text('Boludo, qué temón. Llego 19:30 a la puerta')).toBeVisible();

  await app.send('sos una mierda');
  await expect(app.text(/puede caer mal/)).toBeVisible();
  await expect(app.button('Enviar igual')).toBeVisible();
  await app.button('Cambiar').click();
  await expect(app.id('composer')).toHaveValue('sos una mierda');

  await app.send('mirá www.algo.com');
  await expect(app.text(/no permite enlaces/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enviar igual' })).toHaveCount(0);

  await app.send('te voy a matar');
  await expect(app.text('Retenido. No se entregó.')).toBeVisible();
  await app.wait(1000);
  const mine = (await app.saved()).chats[0].messages.filter((m: { author: unknown }) => m.author === 'me');
  expect(mine.map((m: { status: string }) => m.status)).toEqual(['sent', 'held']);
  await expect(page.locator('input[type=file]')).toHaveCount(0);
});

test('sin conexión el mensaje espera y se puede reintentar', async ({ app }) => {
  await app.start();
  await app.openChat();
  const chat = app.page.url();
  await app.condition('Error del servicio');
  await app.open(chat);
  await app.send('Estoy en la puerta');
  await app.button('Reintentar').click();
  await expect(app.text(/Sigue sin enviarse/)).toBeVisible();
  await app.condition('Normal');
  await app.open(chat);
  await app.button('Reintentar').click();
  await expect(app.text('No se envió.')).toBeHidden();
});

test('mensaje fuera de lugar: llega oculto, se reporta y después se bloquea', async ({ app }) => {
  await app.start();
  await app.openChat();
  const chat = app.page.url();
  await app.open('/prueba');
  await app.button('Mensaje fuera de lugar').click();
  await app.open('/chats');
  await expect(app.button(/^Fin del Mundo\./)).toHaveAccessibleName(/1 sin leer.*mensaje oculto/);
  await app.open(chat);
  await expect(app.text('Mensaje oculto')).toBeVisible();
  await expect(app.page.getByText(/foto en bolas/)).toHaveCount(0);

  await app.button('Reportar').click();
  await app.button('Guardar reporte').click();
  await expect(app.text('Elegí un motivo.')).toBeVisible();
  await app.radio('Mensajes sexuales no deseados').click();
  await app.button('Guardar reporte').click();
  await expect(app.text(/Nadie lo recibe ni lo revisa/)).toBeVisible();
  await app.wait(500);
  expect((await app.saved()).blockedIds).toEqual([]);

  await app.button(/^Bloquear a /).click();
  await app.id('confirm-accept').click();
  await expect(app.text(/está en tu lista de bloqueos/)).toBeVisible();
  await app.button('Listo').click();
  await expect(app.text('Mensaje oculto')).toBeHidden();
  await app.wait(500);
  expect((await app.saved()).blockedIds).toHaveLength(1);

  await app.open('/perfil');
  await app.button(/Mis reportes/).click();
  await expect(app.text('Guardado en este teléfono')).toBeVisible();
  await expect(app.text(/mensaje oculto · Fin del Mundo/)).toBeVisible();
});

test('bloquear desde el menú ofrece reportar aparte; al quedar dos, el chat se pausa', async ({ app }) => {
  await app.start();
  await app.openChat();
  const chat = app.page.url();
  const size = (await app.saved()).plans[0].memberIds.length as number;
  await app.open('/prueba');
  for (let left = size; left > 2; left--) await app.button('Se baja alguien').click();
  await app.open(chat);
  await app.button('Opciones del chat').click();
  await app.button(/Reportar o bloquear$/).click();
  await app.button(/^Bloquear/).click();
  await expect(app.text(/queda de a dos y el chat se pausa/)).toBeVisible();
  await app.id('confirm-accept').click();
  await expect(app.text(/Bloquear no reporta/)).toBeVisible();
  await app.id('confirm-cancel').click();
  await expect(app.text('Quedaron dos')).toBeVisible();
  await app.button('Seguir de a dos').click();
  await app.wait(3000);
  await expect(app.id('composer')).toBeVisible();
});

test('salir corta el acceso y deja reportar', async ({ app }) => {
  await app.start();
  await app.openChat();
  await app.send('Hola');
  await app.button('Opciones del chat').click();
  await app.button('Salir del plan').click();
  await app.id('confirm-accept').click();
  await expect(app.text('Saliste del plan')).toBeVisible();
  await expect(app.text('Hola')).toBeHidden();
  await app.button('Reportar').click();
  await expect(app.text('Sobre quién')).toBeVisible();
  await app.open('/chats');
  await expect(app.text('No tenés chats abiertos')).toBeVisible();
});

test('lo escrito sin enviar sigue ahí al volver al chat, y no aparece después de enviarlo', async ({ app }) => {
  await app.start();
  await app.openChat();
  await app.id('composer').fill('Estoy por sal');
  await app.wait(1000);
  await app.button('Volver').click();
  await app.button('Abrir chat').click();
  await expect(app.id('composer')).toHaveValue('Estoy por sal');
  await app.send('Estoy por salir');
  await app.wait(1000);
  await app.button('Volver').click();
  await app.button('Abrir chat').click();
  await expect(app.id('composer')).toHaveValue('');
});

test('un mensaje sin enviar en un chat archivado dice por qué', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  const chat = page.url();
  await app.condition('Error del servicio');
  await app.open(chat);
  await app.send('Estoy en la puerta');
  await app.condition('Normal');
  await page.clock.setSystemTime(new Date('2027-01-11T12:00:00-03:00'));
  await app.open(chat);
  await expect(app.text('No se envió. El chat ya está archivado.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
});

test('un mensaje de caracteres invisibles no se puede enviar', async ({ app }) => {
  await app.start();
  await app.openChat();
  await app.id('composer').fill('\u200b\u200b');
  await expect(app.button('Enviar')).toBeDisabled();
  await app.id('composer').fill('\u200bhola');
  await expect(app.button('Enviar')).toBeEnabled();
});

test('al bloquear a alguien del grupo desde el plan, se vacía lo que estaba sin enviar', async ({ app, page }) => {
  await app.start();
  await app.openChat();
  await app.id('composer').fill('No me caés bien');
  await app.button('Opciones del chat').click();
  await app.button('Ver el plan').click();
  await app.button(/^Opciones para /).click();
  await app.button(/^Bloquear/).click();
  await app.id('confirm-accept').click();
  await expect(app.text(/Bloquear no reporta/)).toBeVisible();
  await app.id('confirm-cancel').click();
  await app.settle();
  await page.goBack();
  await expect(app.id('composer')).toHaveValue('');
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('segunda:mensaje:')))).toEqual([]);

  await app.id('composer').fill('Llego tipo ocho');
  await app.reload();
  await expect(app.id('composer')).toHaveValue('Llego tipo ocho');
});
