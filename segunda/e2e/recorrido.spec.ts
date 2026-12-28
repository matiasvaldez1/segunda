import { expect, GIG, GIG_DAY, test } from './app';

test('primer inicio: mira sin perfil, abre una fecha y vuelve al mismo día', async ({ app, page }) => {
  await page.goto('/');
  await expect(app.text('Encontrá con quién ir')).toBeVisible();
  await app.button('Solo mirar fechas').click();
  await app.button('Semana siguiente').click();
  await app.id(`day-${GIG_DAY}`).click();
  await expect(app.id(`day-${GIG_DAY}`)).toBeChecked();
  await expect(app.text('Viernes 8 de enero')).toBeVisible();
  await app.id(`gig-${GIG}`).click();
  await expect(app.text('Niceto Club · Palermo')).toBeVisible();
  await expect(app.radio(/En grupo/)).toBeChecked();
  await app.button('Volver').click();
  await expect(app.id(`day-${GIG_DAY}`)).toBeChecked();
  await app.tab(/Perfil/).click();
  await expect(app.text('Todavía no tenés perfil')).toBeVisible();
  await expect(app.text(/Versión de prueba/)).toBeVisible();
  await app.tab(/Fechas/).click();
  await expect(app.id(`day-${GIG_DAY}`)).toBeChecked();
});

test('salta al próximo día con fechas y a otro mes, y muestra la fuente', async ({ app }) => {
  await app.skip();
  await app.button('Ir al jueves 31 de diciembre').click();
  await expect(app.id('day-2026-12-31')).toBeChecked();
  await app.id('month-picker').click();
  await app.radio(/Mayo de 2027/).click();
  await expect(app.id('day-2027-05-20')).toBeInViewport({ ratio: 1 });
  await expect(app.text('Mayo')).toBeVisible();
  await expect(app.text(/^Fechas reales, tomadas de nicetoclub\.com y livepass\.com\.ar/)).toBeVisible();
  await app.button(/^Costa Gris\./).click();
  await expect(app.text('Humboldt 1358')).toBeVisible();
  await expect(app.button(/^Página original/)).toBeVisible();
  await expect(app.text(/confirmá en la página/)).toBeVisible();
});

test('las flechas cambian la lista a esa semana, y lo dicen si está vacía', async ({ app }) => {
  await app.skip();
  await app.button('Semana siguiente').click();
  await expect(app.id('day-2027-01-07')).toBeChecked();
  await expect(app.button(/^Wild Nothing\./)).toHaveCount(0);
  await expect(app.button(/^Cable Pelado\./)).toBeVisible();
  await app.button('Semana siguiente').click();
  await expect(app.id('day-2027-01-11')).toBeChecked();
  await expect(app.id('day-2027-01-11')).toBeInViewport({ ratio: 1 });
  await expect(app.text('No hay fechas esta semana.')).toBeVisible();
  await app.button('Semana anterior').click();
  await app.button('Semana anterior').click();
  await expect(app.id('day-2026-12-31')).toBeChecked();
});

test('con zoom de 200% no se encima nada en Fechas ni en el plan', async ({ app, page }) => {
  await app.start();
  await app.confirmPlan();
  await page.setViewportSize({ width: 195, height: 422 });
  const title = (await app.text('Fin del Mundo').boundingBox())!;
  expect(title.width).toBeGreaterThan(120);
  await app.wait(500);
  await app.open('/');
  const logo = (await page.getByRole('heading', { name: 'Segunda', exact: true }).filter({ visible: true }).boundingBox())!;
  const add = (await app.button('Sumar fecha').boundingBox())!;
  expect(logo.x + logo.width).toBeLessThan(add.x);
  const letters = await page.locator('[data-testid^="day-"]').evaluateAll((days) => days.slice(0, 7).map((day) =>
    [...day.children].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const { left, right } = range.getBoundingClientRect();
      return { left, right };
    })));
  letters.slice(1).forEach((day, i) => day.forEach((box, row) => expect(box.left - letters[i]![row]!.right).toBeGreaterThan(2)));
});

test('sin fechas por venir lo dice', async ({ app, page }) => {
  await app.skip();
  await page.clock.setSystemTime(new Date('2027-06-01T12:00:00-03:00'));
  await app.reload();
  await expect(app.text('Ya pasaron todas las fechas')).toBeVisible();
});

test('de madrugada, lo que empezó anoche no abre la agenda', async ({ app, page }) => {
  await app.skip();
  await page.clock.setSystemTime(new Date('2027-01-08T22:00:00-03:00'));
  await app.reload();
  await expect(app.button(/^Fin del Mundo\./)).toHaveAccessibleName(/Ya empezó/);
  await page.clock.setSystemTime(new Date('2027-01-09T00:30:00-03:00'));
  await app.reload();
  await expect(app.text('Hoy')).toBeVisible();
  await expect(app.text('Empezó anoche')).toHaveCount(0);
  await expect(app.button(/^Fin del Mundo\./)).toHaveCount(0);
});

test('el contador no da números chicos ni lista a nadie', async ({ app }) => {
  await app.skip();
  await expect(app.button(/^Fin del Mundo\./)).toHaveAccessibleName(/6 buscan segunda/);
  await expect(app.button(/^Feli Colina\./)).toHaveAccessibleName(/Hay gente buscando/);
  await expect(app.button(/^Cable Pelado\./)).not.toHaveAccessibleName(/busca/);
});

test('completa el perfil con validación y lo ve en Perfil', async ({ app, page }) => {
  await page.goto('/');
  await app.button('Seguir').click();
  await expect(app.text('Segunda es para mayores de 18.')).toBeVisible();
  await app.fillProfile();
  await app.tab(/Perfil/).click();
  await expect(app.text('vinilo rayado')).toBeVisible();
  await expect(app.text(/Sin verificar/)).toBeVisible();
  await app.button('Editar').click();
  await app.field('Alias').fill('11 5555 4444');
  await app.button('Guardar').click();
  await expect(app.text('Revisá los campos marcados.')).toBeVisible();
  await app.field('Alias').fill('surco cerrado');
  await app.button('Guardar').click();
  await expect(app.text('surco cerrado')).toBeVisible();
});

test('sin perfil, lo elegido en la fecha sobrevive al alta', async ({ app }) => {
  await app.skip();
  await app.open(`/fecha/${GIG}`);
  await app.radio(/Con una persona/).click();
  await app.button('Busco segunda').click();
  await app.checkbox(/18 años/).waitFor();
  await app.fillProfile();
  await expect(app.radio(/Con una persona/)).toBeChecked();
});

test('guarda una fecha y la quita', async ({ app }) => {
  await app.skip();
  await app.open(`/fecha/${GIG}`);
  await app.button('Guardar fecha').click();
  await app.open('/planes');
  await expect(app.text('Guardadas')).toBeVisible();
  await app.id(`saved-${GIG}`).click({ position: { x: 110, y: 24 } });
  await app.button('Quitar de guardadas').click();
  await app.button('Volver').click();
  await expect(app.text('Todavía no tenés planes')).toBeVisible();
});

test('busca en grupo, pasa una propuesta, acepta otra y se abre el chat', async ({ app }) => {
  await app.start();
  await app.search();
  await expect(app.text('En grupo')).toBeVisible();
  await app.wait(4000);
  await app.button('Ver propuesta').click();
  await expect(app.text(/^Serían [3-6] con vos$/)).toBeVisible();
  await expect(app.text(/Tu respuesta es privada/)).toBeVisible();
  const first = (await app.saved()).plans[0].proposal.personIds as string[];
  await app.button('Paso').click();
  await expect(app.text('Buscando segunda')).toBeVisible();
  await app.wait(6000);
  await app.button('Ver propuesta').click();
  await app.button('Aceptar').click();
  await expect(app.text('Esperando respuestas')).toBeVisible();
  await app.wait(500);
  const state = await app.saved();
  expect(state.chats).toEqual([]);
  expect((state.plans[0].proposal.personIds as string[]).filter((id) => first.includes(id))).toEqual([]);
  await app.wait(10_000);
  await expect(app.text('Plan confirmado')).toBeVisible();
  await expect(app.text('En la puerta de Niceto Club')).toBeVisible();
  await app.button('Abrir chat').click();
  await expect(app.text('Antes de escribir')).toBeVisible();
});

test('si el resto no acepta, no se dice quién', async ({ app }) => {
  await app.start();
  await app.condition('No aceptan');
  await app.search();
  await app.wait(4000);
  await app.button('Ver propuesta').click();
  await app.button('Aceptar').click();
  await app.wait(6000);
  await expect(app.text('El plan no se completó. Seguimos buscando.')).toBeVisible();
});

test('cancela una búsqueda', async ({ app }) => {
  await app.start();
  await app.search();
  await app.button('Cancelar búsqueda').click();
  await app.id('confirm-accept').click();
  await expect(app.button('Busco segunda')).toBeVisible();
  await app.wait(10_000);
  expect((await app.saved()).plans).toMatchObject([{ status: 'ended', endReason: 'cancelled' }]);
});

test('antes de buscar se ve con quién y Cambiar muestra las dos opciones', async ({ app, page }) => {
  await app.start();
  await app.open(`/fecha/${GIG}`);
  await expect(app.text('Vas a buscar en grupo.')).toBeInViewport({ ratio: 1 });
  await app.button('Cambiar con quién ir').click();
  const footer = (await app.id('change-mode').boundingBox())!.y;
  for (const id of ['mode-group', 'mode-one']) {
    const box = (await page.getByTestId(id).boundingBox())!;
    expect(box.y).toBeGreaterThan(52);
    expect(box.y + box.height).toBeLessThan(footer);
  }
  await app.radio(/Con una persona/).click();
  await expect(app.text('Vas a buscar con una persona.')).toBeVisible();
  await app.button('Busco segunda').click();
  await expect(app.text('Buscando segunda')).toBeVisible();
  await app.wait(500);
  expect((await app.saved()).plans).toMatchObject([{ mode: 'one' }]);
});
