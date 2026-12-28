// Sin import: traer los tipos de Node cambiaría los de toda la app.
const { spawnSync } = jest.requireActual('node:child_process');
const { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } = jest.requireActual('node:fs');
const { tmpdir } = jest.requireActual('node:os');
const path = jest.requireActual('node:path');
const { execPath } = jest.requireActual('node:process');

const REPO = "'https://github.com/matiasvaldez1/segunda.git'";
const js = '_expo/static/js/web';
let folder = '';
let dist = '';
let remote = '';

// Solo se permite el protocolo de archivos: esta prueba no puede salir a la red.
const run = (command: string, args: string[], cwd = folder) => spawnSync(command, args, {
  cwd, encoding: 'utf8', env: { ...process.env, GIT_ALLOW_PROTOCOL: 'file', GIT_CONFIG_GLOBAL: path.join(folder, 'gitconfig') },
});
const git = (...args: string[]) => {
  const { status, stdout, stderr } = run('git', args);
  if (status !== 0) throw new Error(stderr);
  return stdout;
};
const online = () => git('--git-dir', remote, 'ls-tree', '--name-only', 'main', `${js}/`).split('\n').filter(Boolean).map((f: string) => path.basename(f)).sort();
const upload = () => run(execPath, ['segunda/scripts/publicar-web.mjs', 'subir', 'prueba']);

function build(files: Record<string, string>, { list = true } = {}) {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(path.join(dist, js), { recursive: true });
  writeFileSync(path.join(dist, '404.html'), '');
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dist, js, name), text);
  if (list) writeFileSync(path.join(dist, '_expo/propios.json'), JSON.stringify(Object.keys(files)));
}

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'segunda-publicar-'));
  dist = path.join(folder, '.tmp/pages/app/dist');
  remote = path.join(folder, 'remoto.git');
  writeFileSync(path.join(folder, 'gitconfig'), '[core]\n\tautocrlf = true\n');
  mkdirSync(path.join(folder, 'segunda/scripts'), { recursive: true });
  const source = readFileSync(path.resolve('scripts/publicar-web.mjs'), 'utf8');
  const local = source.replace(REPO, JSON.stringify(remote));
  if (local.includes('github.com/')) throw new Error('La prueba apuntaría al repositorio real.');
  writeFileSync(path.join(folder, 'segunda/scripts/publicar-web.mjs'), local);
  git('init', '-q', '--bare', '-b', 'main', remote);
  // Lo publicado antes de este cambio no dice qué archivos son suyos.
  build({ 'entry-01.js': 'uno\n', 'mapa-01.js': 'mapa\n' }, { list: false });
  const first = (...args: string[]) => git('-C', dist, '-c', 'user.name=x', '-c', 'user.email=x@x', ...args);
  first('init', '-q', '-b', 'main');
  first('add', '-A');
  first('commit', '-q', '-m', 'primera');
  first('push', '-q', remote, 'main');
});
afterEach(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));

test('subir conserva los archivos de la versión anterior y ninguno más viejo', () => {
  build({ 'entry-02.js': 'dos', 'mapa-01.js': 'mapa\n' });
  expect(upload()).toMatchObject({ status: 0 });
  expect(online()).toEqual(['entry-01.js', 'entry-02.js', 'mapa-01.js']);
  expect(git('--git-dir', remote, 'show', `main:${js}/entry-01.js`)).toBe('uno\n');

  // Subir de nuevo lo mismo no cambia cuál es la anterior.
  writeFileSync(path.join(dist, 'robots.txt'), 'x');
  expect(upload()).toMatchObject({ status: 0 });
  expect(online()).toEqual(['entry-01.js', 'entry-02.js', 'mapa-01.js']);

  build({ 'entry-03.js': 'tres', 'mapa-03.js': 'mapa nuevo' });
  expect(upload()).toMatchObject({ status: 0 });
  expect(online()).toEqual(['entry-02.js', 'entry-03.js', 'mapa-01.js', 'mapa-03.js']);
});

test('no conserva flyers ni sube si los hay', () => {
  build({ 'entry-02.js': 'dos', 'flyers-02.js': 'x' });
  expect(upload().status).not.toBe(0);
  expect(online()).toEqual(['entry-01.js', 'mapa-01.js']);

  build({ 'entry-02.js': 'dos' });
  rmSync(path.join(dist, '_expo/propios.json'));
  expect(upload().stderr).toContain('Falta armar');
  expect(existsSync(path.join(dist, '.git'))).toBe(false);
  expect(readdirSync(path.join(dist, js))).toEqual(['entry-02.js']);
});
