import { expect, test as base, type Locator, type Page } from '@playwright/test';

import { serveMap } from './mapa';

/** Lunes 28 de diciembre de 2026, 10 h en Buenos Aires. Con hora fija y src/data/agenda.fixture.ts la agenda y los grupos no cambian. */
export const NOW = '2026-12-28T10:00:00-03:00';

/** Fin del Mundo, viernes 8 de enero, 20 h, Niceto Club */
export const GIG = 'fin-del-mundo-2027-01-08';
export const GIG_DAY = '2027-01-08';

/** La pila deja montadas las pantallas de atrás: vale el último elemento visible. */
const top = (locator: Locator) => locator.filter({ visible: true }).last();

export class App {
  constructor(readonly page: Page) {}

  button = (name: string | RegExp) => this.calm(top(this.page.getByRole('button', { name, exact: typeof name === 'string' })));
  text = (text: string | RegExp) => top(this.page.getByText(text, { exact: typeof text === 'string' }));
  field = (name: string | RegExp) => top(this.page.getByRole('textbox', { name }));
  radio = (name: string | RegExp) => top(this.page.getByRole('radio', { name }));
  checkbox = (name: string | RegExp) => top(this.page.getByRole('checkbox', { name }));
  id = (testId: string | RegExp) => this.calm(top(this.page.getByTestId(testId)));
  tab = (name: RegExp) => this.page.getByRole('tab', { name });

  /** Adelanta el reloj de la app: respuestas simuladas, avisos y guardado. */
  wait = (ms: number) => this.page.clock.runFor(ms);

  /** Pasa el margen que descarta el segundo toque de un doble toque en el mismo lugar. */
  settle = () => this.wait(600);

  /** Una persona no toca dos botones en el mismo lugar en milisegundos; Playwright, sí. */
  private calm(locator: Locator): Locator {
    const click = locator.click.bind(locator);
    locator.click = async (options) => {
      await locator.waitFor();
      await this.settle();
      await click(options);
    };
    return locator;
  }

  async reload() {
    await this.wait(1000);
    await this.page.reload();
  }

  async open(path: string) {
    await this.wait(1000);
    await this.page.goto(path);
  }

  saved = () => this.page.evaluate(() => JSON.parse(localStorage.getItem('segunda:state')!).state);

  async skip() {
    await this.page.goto('/');
    await this.button('Solo mirar fechas').click();
    await expect(this.id('agenda-scroll')).toBeVisible();
  }

  async fillProfile() {
    await this.checkbox(/18 años/).click();
    await this.radio('25 a 34').click();
    await this.button('Seguir').click();
    await this.field('Alias').fill('vinilo rayado');
    await this.radio('Vinilo').click();
    await this.button('Seguir').click();
    await this.field('Bandas').fill('Fin del Mundo');
    await this.checkbox('Shoegaze').click();
    await this.radio('Una o dos veces por mes').click();
    await this.button('Seguir').click();
    await expect(this.radio(/En grupo/)).toBeChecked();
    await this.button('Crear perfil').click();
  }

  async start() {
    await this.page.goto('/');
    await this.fillProfile();
    await expect(this.id('agenda-scroll')).toBeVisible();
  }

  async search() {
    await this.open(`/fecha/${GIG}`);
    await this.button('Busco segunda').click();
    await expect(this.text('Buscando segunda')).toBeVisible();
  }

  async confirmPlan() {
    await this.search();
    await this.wait(4000);
    await this.button('Ver propuesta').click();
    await this.button('Aceptar').click();
    await this.wait(10_000);
    await expect(this.text('Plan confirmado')).toBeVisible();
  }

  async openChat() {
    await this.confirmPlan();
    await this.button('Abrir chat').click();
    await this.button('Entendido, abrir el chat').click();
    await expect(this.id('composer')).toBeVisible();
  }

  async send(text: string) {
    await this.id('composer').fill(text);
    await this.button('Enviar').click();
  }

  async condition(name: string) {
    await this.open('/prueba');
    await this.radio(new RegExp(`^${name}`)).click();
    await expect(this.radio(new RegExp(`^${name}`))).toBeChecked();
  }
}

export const test = base.extend<{ app: App }>({
  app: async ({ page }, run) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    await page.clock.install({ time: new Date(NOW) });
    await serveMap(page);
    await run(new App(page));
    expect(problems, 'errores en la consola').toEqual([]);
  },
});

export { expect };
