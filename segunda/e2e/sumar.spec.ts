import { expect, GIG, test, type App } from './app';

const FLYER = 'assets/tapas/criolla.png';

async function pickFlyer(app: App) {
  const chooser = app.page.waitForEvent('filechooser');
  await app.button('Subir foto o flyer').click();
  await (await chooser).setFiles(FLYER);
  await expect(app.button('Quitar')).toBeVisible();
}

async function pickDate(app: App, day: string, time: string | RegExp) {
  await app.id('date-time').click();
  await app.id('day').fill(day);
  if (typeof time === 'string') {
    await app.radio('Otra').click();
    await app.id('time').fill(time);
  } else {
    await app.radio(time).click();
  }
  await app.id('use-date-time').click();
  await expect(app.id('use-date-time')).toHaveCount(0);
}

async function fill(app: App, name: string, venue: string, when: string) {
  await app.field('Nombre de la fecha').fill(name);
  await app.id('venue').click();
  await app.field('Buscar lugar').fill(venue);
  await app.button(new RegExp(`^${venue}`, 'i')).click();
  const [day = '', time = ''] = when.split('T');
  await pickDate(app, day, time);
}

test('suma una fecha sin imagen y queda pendiente', async ({ app }) => {
  await app.start();
  await app.button('Sumar fecha').click();
  await expect(app.text('También buscás segunda para ir')).toBeVisible();
  await expect(app.text(/va esta portada/)).toBeVisible();
  await app.button('Enviar fecha').click();
  await expect(app.id('summary')).toHaveText('Revisá: nombre, lugar, día y hora.');
  for (const error of ['Escribí el nombre de la fecha.', 'Elegí el lugar.', 'Elegí día y hora.']) {
    await expect(app.text(error)).toBeVisible();
  }

  await app.id('date-time').click();
  await expect(app.button('Elegí el día')).toBeDisabled();
  await app.radio('Hoy').click();
  await expect(app.button('Elegí la hora')).toBeDisabled();
  await app.radio('Otra').click();
  await app.id('time').fill('09:00');
  await expect(app.button('Ese horario ya pasó')).toBeDisabled();
  await app.id('time').fill('01:00');
  await app.id('change-day').click();
  await app.id('day').fill('2027-01-09');
  await expect(app.text('Es la noche del viernes 8 al sábado 9.')).toBeVisible();
  await app.button('Cerrar').click({ position: { x: 20, y: 20 } });

  await fill(app, 'Humedad Relativa', 'La Trastienda', '2027-01-07T21:30');
  await expect(app.id('summary')).toHaveCount(0);
  await app.id('extras').click();
  await app.field(/Quiénes tocan/).fill('Humedad Relativa, Los Otros');
  await app.field(/Entradas/).fill('no es un enlace');
  await expect(app.id('summary')).toHaveText('Revisá: entradas.');
  await app.field(/Entradas/).fill('entradas.com.ar/humedad');
  await app.button('Enviar fecha').click();
  await expect(app.text(/no se comparte ni la revisa nadie/)).toBeVisible();
  await app.button('Ver la fecha').click();
  await expect(app.text('Los Otros')).toBeVisible();
  await expect(app.text('entradas.com.ar')).toBeVisible();
  await expect(app.text(/Solo la ves vos/)).toBeVisible();
  await expect(app.page.getByTestId('gig-action')).toHaveCount(0);

  await app.wait(500);
  expect((await app.saved()).ownGigs).toMatchObject([{ status: 'pending', alsoSeeking: true }]);
  await app.open('/planes');
  await expect(app.text('Fechas que sumaste')).toBeVisible();

  await app.open('/prueba');
  await app.button('Aprobar').click();
  await app.open('/planes');
  await expect(app.text('Buscando')).toBeVisible();
});

test('sin imagen se elige la portada, que sobrevive a recargar, enviar y corregir', async ({ app }) => {
  const shown = (id: string) => app.page.locator(`img[src*="/tapas/${id}."]`).filter({ visible: true });
  await app.start();
  await app.button('Sumar fecha').click();
  await expect(app.page.getByRole('img', { name: 'Portada: Público' })).toBeVisible();
  await app.button('Cambiar portada').click();
  await expect(app.page.getByRole('radiogroup', { name: 'Portada' })).toBeVisible();
  await expect(app.radio('Público')).toBeChecked();
  const radios = app.page.getByRole('radio').filter({ visible: true });
  await expect(radios).toHaveCount(22);
  for (const box of await radios.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON()))) {
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await app.radio('Bombo legüero').click();
  await expect(app.page.getByRole('radiogroup', { name: 'Portada' })).toHaveCount(0);
  await expect(app.page.getByRole('img', { name: 'Portada: Bombo legüero' })).toBeVisible();
  await app.reload();
  await expect(app.page.getByRole('img', { name: 'Portada: Bombo legüero' })).toBeVisible();

  await pickFlyer(app);
  await expect(app.id('change-cover')).toHaveCount(0);
  await app.button('Quitar').click();
  await expect(app.page.getByRole('img', { name: 'Portada: Bombo legüero' })).toBeVisible();

  await fill(app, 'Humedad Relativa', 'La Trastienda', '2027-01-07T21:30');
  await app.button('Enviar fecha').click();
  await expect(shown('bombo')).toHaveCount(1);
  await app.button('Ver la fecha').click();
  await expect(shown('bombo')).toHaveCount(1);
  await app.open('/prueba');
  await app.button('Rechazar').click();
  await app.open('/planes');
  await app.button(/^Humedad Relativa\..*Corregir$/).click();
  await expect(app.page.getByRole('img', { name: 'Portada: Bombo legüero' })).toBeVisible();
});

test('la hoja abre en la portada elegida y se elige con la barra espaciadora', async ({ app }) => {
  await app.start();
  await app.button('Sumar fecha').click();
  await app.button('Cambiar portada').click();
  await app.radio('Pandereta').focus();
  await app.page.keyboard.press(' ');
  await expect(app.page.getByRole('radiogroup', { name: 'Portada' })).toHaveCount(0);
  await expect(app.page.getByRole('img', { name: 'Portada: Pandereta' })).toBeVisible();
  await app.button('Cambiar portada').click();
  await expect(app.radio('Pandereta')).toBeInViewport({ ratio: 0.9 });
});

test('una fecha repetida ofrece la que ya existe', async ({ app }) => {
  await app.start();
  await app.open('/sumar');
  await fill(app, 'fin del mundo', 'Niceto Club', '2027-01-08T20:00');
  await app.button('Enviar fecha').click();
  await expect(app.text('Esta fecha ya está cargada')).toBeVisible();
  await expect(app.id('duplicate-distinct')).toHaveCount(0);
  await app.button('Corregir mis datos').click();
  await pickDate(app, '2027-01-08', /^21\sh$/);
  await app.button('Enviar fecha').click();
  await expect(app.id('duplicate-distinct')).toHaveText('Es otra fecha');
  await app.id('duplicate-join').click();
  await expect(app.text('Buscando segunda')).toBeVisible();
  await expect(app.page).toHaveURL(new RegExp(`buscar/${GIG}`));
  await app.wait(500);
  const saved = await app.saved();
  expect(saved.ownGigs).toEqual([]);
  expect(saved.draft.name).toBe('');
  expect(saved.plans).toMatchObject([{ gigId: GIG }]);
});

test('un lugar que no está en la lista se marca en el mapa', async ({ app }) => {
  await app.start();
  await app.button('Sumar fecha').click();
  await pickFlyer(app);
  await app.id('venue').click();
  await app.field('Buscar lugar').fill('Sala Inventada');
  await expect(app.text(/No encontramos ese nombre/)).toBeVisible();
  await app.button('No está en la lista').click();
  await app.id('venue-map-surface').click({ position: { x: 185, y: 345 } });
  await expect(app.field('Nombre del lugar')).toHaveValue('Sala Inventada');
  await app.field('Nombre del lugar').fill('Mi casa');
  await app.button('Usar este lugar').click();
  await expect(app.text(/no una casa/)).toBeVisible();
  await app.field('Nombre del lugar').fill('Casa de Marta');
  await app.button('Usar este lugar').click();
  await app.button('No, es una casa').click();
  await app.wait(500);
  await expect(app.text(/no una casa/)).toBeVisible();
  await app.field('Nombre del lugar').fill('Nizeto');
  await expect(app.id('known-niceto')).toContainText('¿Es Niceto Club?');
  await app.field('Nombre del lugar').fill('Sala Inventada');
  await app.button('Usar este lugar').click();
  await expect(app.id('venue')).toContainText('Sala Inventada');
  await expect(app.button('Quitar')).toBeVisible();
  await app.id('venue').click();
  await app.button(/^Sala Inventada.*Elegido$/).click();
  await expect(app.field('Nombre del lugar')).toHaveValue('Sala Inventada');
  await app.button('Volver').click();
  await app.button('Volver').click();
  await expect(app.id('venue')).toContainText('Sala Inventada');
});

test('el borrador se conserva y una rechazada se corrige', async ({ app }) => {
  await app.start();
  await app.button('Sumar fecha').click();
  await fill(app, 'Humedad Relativa', 'La Trastienda', '2027-01-07T21:30');
  await app.button('Volver').click();
  await app.button(/Guardar borrador/).click();
  await expect(app.button('Sumar fecha')).toBeVisible();
  await app.reload();
  await app.button('Sumar fecha').click();
  await expect(app.field('Nombre de la fecha')).toHaveValue('Humedad Relativa');
  await app.button('Enviar fecha').click();
  await app.button('Listo').click();
  await app.open('/prueba');
  await app.button('Rechazar').click();
  await app.open('/planes');
  await app.button(/^Humedad Relativa\..*Corregir$/).click();
  await expect(app.text('Corregir fecha')).toBeVisible();
  await expect(app.text(/No pudimos confirmar el lugar/)).toBeVisible();
});

test('corregir una rechazada pregunta antes de pisar otro borrador', async ({ app }) => {
  await app.start();
  await app.open('/sumar');
  await fill(app, 'Rechazada', 'La Trastienda', '2027-01-07T21:30');
  await app.button('Enviar fecha').click();
  await app.button('Listo').click();
  await app.open('/prueba');
  await app.button('Rechazar').click();
  await app.open('/sumar');
  await app.field('Nombre de la fecha').fill('Mi borrador largo');
  await app.open('/planes');
  const row = app.button(/^Rechazada\..*Corregir$/);
  await row.click();
  await expect(app.text(/“Mi borrador largo” sin enviar/)).toBeVisible();
  await app.id('confirm-cancel').click();
  await app.wait(500);
  expect((await app.saved()).draft.name).toBe('Mi borrador largo');
  await row.click();
  await app.id('confirm-accept').click();
  await expect(app.field('Nombre de la fecha')).toHaveValue('Rechazada');
  await app.button('Enviar fecha').click();
  await app.button('Ver la fecha').click();
  await expect(app.text('Rechazada')).toBeVisible();
  await expect(app.text('Pendiente')).toBeVisible();
});

test('una fecha cancelada no se ofrece para buscar y se puede enviar igual', async ({ app }) => {
  await app.start();
  await app.open(`/fecha/${GIG}`);
  await app.button('Guardar fecha').click();
  await app.open('/prueba');
  await app.button('Cancelar fecha').click();
  await app.open('/sumar');
  await fill(app, 'Fin del Mundo', 'Niceto Club', '2027-01-08T20:00');
  await app.button('Enviar fecha').click();
  await expect(app.text('Esta fecha figura cancelada')).toBeVisible();
  await expect(app.text('Se canceló')).toBeVisible();
  await app.id('duplicate-distinct').click();
  await expect(app.text(/no se comparte ni la revisa nadie/)).toBeVisible();
});

test('una pendiente se corrige sin duplicarla y se borra con confirmación', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar');
  await fill(app, 'Humedad Relatiba', 'La Trastienda', '2027-01-07T21:30');
  await app.button('Enviar fecha').click();
  await app.button('Listo').click();
  await app.open('/planes');
  await app.button(/^Humedad Relatiba\..*Ver fecha$/).click();
  await app.button('Corregir').click();
  await expect(app.text('Corregir fecha')).toBeVisible();
  await app.field('Nombre de la fecha').fill('Humedad Relativa');
  await app.button('Enviar fecha').click();
  await expect(app.text(/Jueves 7 de enero de 2027/)).toBeVisible();
  await app.wait(500);
  expect((await app.saved()).ownGigs).toMatchObject([{ name: 'Humedad Relativa', status: 'pending' }]);

  await app.open('/planes');
  await app.button(/^Humedad Relativa\..*Ver fecha$/).click();
  await app.button('Borrar esta fecha').click();
  await app.id('confirm-cancel').click();
  await expect(app.button('Corregir')).toBeVisible();
  await app.button('Borrar esta fecha').click();
  await app.id('confirm-accept').click();
  await expect(app.text('Borraste la fecha.')).toBeVisible();
  await expect(page).toHaveURL(/\/planes$/);
  await expect(app.text('Todavía no tenés planes')).toBeVisible();
  await app.reload();
  await expect(app.text('Todavía no tenés planes')).toBeVisible();
});

test('después de corregir desde la fecha, Volver y Borrar salen de una sola vez', async ({ app, page }) => {
  await app.start();
  await app.open('/sumar');
  await fill(app, 'Humedad Relativa', 'La Trastienda', '2027-01-07T21:30');
  await app.button('Enviar fecha').click();
  await app.button('Listo').click();
  const correct = async () => {
    await app.button(/^Humedad Relativa\..*Ver fecha$/).click();
    await app.button('Corregir').click();
    await app.button('Enviar fecha').click();
    await app.button('Ver la fecha').click();
    await expect(page).toHaveURL(/\/fecha\//);
  };
  await app.tab(/Mis planes/).click();
  await correct();
  await app.button('Volver').click();
  await expect(page).toHaveURL(/\/planes$/);
  await correct();
  await app.button('Borrar esta fecha').click();
  await app.id('confirm-accept').click();
  await expect(app.text('Borraste la fecha.')).toBeVisible();
  await expect(page).toHaveURL(/\/planes$/);
  await expect(app.text('Todavía no tenés planes')).toBeVisible();
});

test('con zoom de 200%, Sumar fecha entra a lo ancho y las filas no cortan el nombre', async ({ app, page }) => {
  const inside = async (names: string[]) => {
    for (const name of names) {
      const box = (await app.button(name).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(195);
    }
    const overflow = await page.evaluate(() => [...document.querySelectorAll('div')]
      .filter((el) => el.checkVisibility() && /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollWidth > el.clientWidth + 1).length);
    expect(overflow).toBe(0);
  };
  const whole = async () => {
    const box = (await app.text('Boom Boom Kid').boundingBox())!;
    expect(box.width).toBeGreaterThan(120);
  };
  await app.start();
  await app.open('/sumar');
  await fill(app, 'Boom Boom Kid', 'La Trastienda', '2027-01-07T21:30');
  await page.setViewportSize({ width: 195, height: 422 });
  await inside(['Subir foto o flyer', 'Cambiar portada']);
  await pickFlyer(app);
  await inside(['Cambiar imagen', 'Quitar']);
  await app.button('Enviar fecha').click();
  await expect(app.text('Quedó pendiente')).toBeVisible();
  await whole();
  await app.open('/planes');
  await expect(app.text('Fechas que sumaste')).toBeVisible();
  await whole();
});

test('un PNG transparente queda sobre fondo blanco', async ({ app, page }) => {
  await app.start();
  await app.button('Sumar fecha').click();
  const chooser = page.waitForEvent('filechooser');
  await app.button('Subir foto o flyer').click();
  await (await chooser).element().evaluate(async (input: HTMLInputElement) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 2000;
    canvas.getContext('2d')!.fillRect(0, 0, 800, 2000);
    const png = await new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), 'image/png'));
    const files = new DataTransfer();
    files.items.add(new File([png], 'flyer.png', { type: 'image/png' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(app.button('Quitar')).toBeVisible();
  await app.wait(500);
  const { imageUri } = (await app.saved()).draft;
  expect(imageUri).toMatch(/^data:image\/jpeg/);
  const pixels = await page.evaluate(async (uri) => {
    const image = new Image();
    image.src = uri;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(image, 0, 0);
    const at = (x: number) => context.getImageData(Math.round(image.width * x), 300, 1, 1).data[0]!;
    return { width: image.width, height: image.height, left: at(0.25), right: at(0.75) };
  }, imageUri);
  expect(pixels).toMatchObject({ width: 960, height: 1200 });
  expect(pixels.left).toBeLessThan(10);
  expect(pixels.right).toBeGreaterThan(245);
});

test('en el mapa, Avellaneda y el río avisan que no son CABA', async ({ app }) => {
  await app.start();
  const map = app.id('venue-map-surface');
  for (const [x, y] of [[0.8, 0.85], [0.9, 0.1], [0.05, 0.1]] as const) {
    // Marcar acerca el mapa: cada punto se prueba desde la vista general.
    await app.open('/sumar/mapa');
    await map.waitFor();
    const { width, height } = (await map.boundingBox())!;
    await map.click({ position: { x: width * x, y: height * y } });
    await expect(app.text('Por ahora solo hay fechas en CABA.')).toBeVisible();
  }
  await app.field('Nombre del lugar').fill('Bar de Avellaneda');
  await app.button('Usar este lugar').click();
  await expect(app.button('Usar este lugar')).toBeVisible();
  await app.open('/sumar/mapa');
  await map.click({ position: { x: 185, y: 345 } });
  await expect(app.text('Por ahora solo hay fechas en CABA.')).toHaveCount(0);
});

test('más de un año adelante no se puede elegir, y el año se ve', async ({ app }) => {
  await app.start();
  await app.open('/sumar');
  await app.id('date-time').click();
  await app.id('day').fill('2028-01-08');
  await app.radio(/^21\sh$/).click();
  await expect(app.id('use-date-time')).toHaveText('Elegí dentro de los próximos 12 meses');
  await expect(app.id('use-date-time')).toBeDisabled();
  await app.id('day').fill('2027-12-26');
  await expect(app.id('use-date-time')).toHaveText(/^Domingo 26 de diciembre de 2027 · 21\sh$/);
  await app.id('use-date-time').click();
  await expect(app.id('date-time')).toContainText('de 2027');
});

test('un nombre largo pegado no se corta y avisa', async ({ app }) => {
  const name = 'Festival Internacional de Bandas Independientes del Conurbano y Alrededores Vol. 12 Edición Aniversario';
  await app.start();
  await app.open('/sumar');
  await app.field('Nombre de la fecha').fill(name);
  await app.field('Nombre de la fecha').blur();
  await expect(app.text('Usá hasta 80 caracteres.')).toBeVisible();
  await expect(app.field('Nombre de la fecha')).toHaveValue(name);
});

test('con zoom de 200%, el flyer del plan va arriba del título', async ({ app, page }) => {
  await app.start();
  await app.button('Sumar fecha').click();
  await pickFlyer(app);
  await fill(app, 'Boom Boom Kid', 'La Trastienda', '2027-01-07T21:30');
  await app.button('Enviar fecha').click();
  await app.button('Listo').click();
  await app.open('/prueba');
  await app.button('Aprobar').click();
  await app.wait(500);
  const [plan] = (await app.saved()).plans;
  await page.setViewportSize({ width: 195, height: 422 });
  await app.open(`/buscar/${plan.gigId}`);
  const title = (await app.text('Boom Boom Kid').boundingBox())!;
  expect(title.x).toBeLessThan(25);
  expect(title.width).toBeGreaterThan(120);
});
