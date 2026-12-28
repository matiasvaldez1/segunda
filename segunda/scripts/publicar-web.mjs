// Publica la demo en GitHub Pages desde una copia, sin flyers.
// node scripts/publicar-web.mjs copiar | armar | subir "mensaje"
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
// Por la ruta real: Expo no exporta si la carpeta es un enlace a otro disco.
const app = realpathSync(path.resolve(root, '../.tmp/pages/app'));
const dist = path.join(app, 'dist');
const repo = 'https://github.com/matiasvaldez1/segunda.git';
const base = '/segunda';
const site = 'https://matiasvaldez1.github.io';
const scripts = '_expo/static/js/web';
/** Qué archivos de `scripts` son de esa versión y no de la anterior. */
const ownList = '_expo/propios.json';
const author = ['-c', 'user.name=matiasvaldez1', '-c', 'user.email=78653374+matiasvaldez1@users.noreply.github.com'];

function run(command, args, cwd) {
  const { status } = spawnSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, EXPO_NO_TELEMETRY: '1' } });
  if (status !== 0) throw new Error(`Falló ${command} ${args[0]}`);
}

/** Un archivo de la versión publicada, sin que git le cambie los saltos de línea. `null` si no está. */
function published(file) {
  const { status, stdout } = spawnSync('git', ['cat-file', 'blob', `FETCH_HEAD:${file}`], { cwd: dist, maxBuffer: 1 << 28 });
  return status === 0 ? stdout : null;
}

/** Una página que quedó en caché pide los archivos de su versión: se suben también los de la anterior, y ninguno más viejo. */
function keepPrevious() {
  const folder = path.join(dist, scripts);
  const own = JSON.parse(readFileSync(path.join(dist, ownList), 'utf8'));
  for (const name of readdirSync(folder)) if (!own.includes(name)) rmSync(path.join(folder, name), { recursive: true });

  const { status, stdout } = spawnSync('git', ['ls-tree', '--name-only', 'FETCH_HEAD', `${scripts}/`], { cwd: dist, encoding: 'utf8' });
  if (status !== 0) throw new Error('No se pudo leer la versión publicada.');
  const all = stdout.split('\n').filter(Boolean).map((file) => path.posix.basename(file));
  const list = published(ownList);
  const previous = list ? JSON.parse(list.toString()) : all;
  // Al subir otra vez lo mismo, la anterior sigue siendo la que ya estaba guardada.
  const same = previous.length === own.length && previous.every((name) => own.includes(name));
  const kept = all.filter((name) => (same || previous.includes(name)) && !own.includes(name) && /^[\w.-]+\.js$/.test(name) && !isFlyer(name));
  for (const name of kept) writeFileSync(path.join(folder, name), published(`${scripts}/${name}`));
}

const isFlyer = (name) => /flyer|\.jpe?g$/i.test(name);

function edit(file, change) {
  const before = readFileSync(file, 'utf8');
  const after = change(before);
  if (after === before) throw new Error(`No se pudo adaptar ${path.basename(file)}`);
  writeFileSync(file, after);
}

/** Todo lo que piden la página y el manifest tiene que estar en la carpeta que se sube. */
function verify() {
  const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
  const links = [...html.matchAll(/ (?:href|src)="(\/[^"]*)"/g)].map(([, link]) => link);
  const preview = html.match(/ property="og:image" content="([^"]*)"/)?.[1] ?? '';
  if (!preview.startsWith(`${site}${base}/`) || !existsSync(path.join(dist, preview.slice(site.length + base.length)))) throw new Error('Falta la imagen de la vista previa.');
  const { icons } = JSON.parse(readFileSync(path.join(dist, 'manifest.json'), 'utf8'));
  const missing = [...links, ...icons.map(({ src }) => `${base}/${src}`)]
    .filter((link) => !link.startsWith(`${base}/`) || !existsSync(path.join(dist, link.slice(base.length))));
  if (missing.length > 0) throw new Error(`Faltan en la versión: ${missing.join(', ')}`);
}

const steps = {
  copiar() {
    for (const name of ['src', 'assets', 'public', 'scripts', 'agenda']) {
      rmSync(path.join(app, name), { recursive: true, force: true });
      cpSync(path.join(root, name), path.join(app, name), { recursive: true });
    }
    for (const name of ['app.json', 'package.json', 'package-lock.json', 'tsconfig.json']) copyFileSync(path.join(root, name), path.join(app, name));
    const modules = path.join(app, 'node_modules');
    const installed = (folder) => existsSync(path.join(folder, '.package-lock.json')) && readFileSync(path.join(folder, '.package-lock.json'), 'utf8');
    if (installed(modules) !== installed(path.join(root, 'node_modules'))) {
      rmSync(modules, { recursive: true, force: true });
      cpSync(realpathSync(path.join(root, 'node_modules')), modules, { recursive: true });
    }
    run(process.execPath, ['scripts/flyers.mjs', '--quitar'], app);
    edit(path.join(app, 'app.json'), (text) => {
      const config = JSON.parse(text);
      config.expo.experiments = { ...config.expo.experiments, baseUrl: base };
      return JSON.stringify(config, null, 2);
    });
    edit(path.join(app, 'public/index.html'), (text) => text
      .replaceAll(' href="/', ` href="${base}/`)
      .replace('content="/compartir.png"', `content="${site}${base}/compartir.png"`)
      .replace('</title>', '</title>\n    <meta name="robots" content="noindex, nofollow" />')
      .replace('</style>', `  body { display: flex; flex-direction: column; }
      #root { height: auto; min-height: 0; }
      #aviso { margin: 0; padding: calc(env(safe-area-inset-top) + 7px) 16px 7px; background: #1b1d19; color: #acafa9; border-bottom: 1px solid #30322e; font: 13px/18px system-ui, sans-serif; text-align: center; }
      [data-apretado] #aviso { display: none; }
    </style>`)
      .replace('<div id="root">', '<p id="aviso">Es una prueba: la gente y los chats son simulados.</p>\n    <div id="root">'));
  },
  armar() {
    rmSync(dist, { recursive: true, force: true });
    run(process.execPath, ['node_modules/expo/bin/cli', 'export', '--platform', 'web', '--output-dir', 'dist'], app);
    copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'));
    writeFileSync(path.join(dist, '.nojekyll'), '');
    writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
    writeFileSync(path.join(dist, ownList), JSON.stringify(readdirSync(path.join(dist, scripts))));
    cpSync(path.join(root, 'para-github/lista'), dist, { recursive: true });
    verify();
  },
  subir(message = 'actualizar demo') {
    if (!existsSync(path.join(dist, '404.html')) || !existsSync(path.join(dist, ownList))) throw new Error('Falta armar la versión.');
    if (readdirSync(dist, { recursive: true }).map(String).some(isFlyer)) throw new Error('Hay flyers en la versión pública.');
    rmSync(path.join(dist, '.git'), { recursive: true, force: true });
    run('git', ['init', '-q', '-b', 'main'], dist);
    run('git', ['remote', 'add', 'origin', repo], dist);
    run('git', ['fetch', '-q', '--depth', '1', 'origin', 'main'], dist);
    run('git', ['reset', '-q', '--soft', 'FETCH_HEAD'], dist);
    keepPrevious();
    run('git', ['add', '-A'], dist);
    // En Windows git no ve el permiso que la Mac necesita para abrirlo con doble clic.
    if (existsSync(path.join(dist, 'Iniciar.command'))) run('git', ['update-index', '--chmod=+x', 'Iniciar.command'], dist);
    run('git', [...author, 'commit', '-q', '-m', message], dist);
    run('git', ['-c', 'http.postBuffer=52428800', 'push', '-q', 'origin', 'main'], dist);
  },
};

const [step, message] = process.argv.slice(2);
if (!Object.hasOwn(steps, step ?? '')) throw new Error('Usá copiar, armar o subir.');
steps[step](message);
