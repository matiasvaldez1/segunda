// Arma src/data/agenda.generated.ts con agenda/muestras y agenda/seleccion.json. Uso: npm run agenda
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { assignCovers, isCoverId } from '../src/data/covers.ts';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'src/data/agenda.generated.ts');
const read = (file) => JSON.parse(readFileSync(path.join(root, 'agenda', file), 'utf8'));

const venueIds = {
  'Niceto Club': 'niceto',
  'Niceto Bar': 'niceto-bar',
  'Humboldt | Niceto Club': 'humboldt',
  'Humboldt 1358': 'humboldt',
  'Ciudad Cultural Konex': 'konex',
  'Café Berlín': 'cafe-berlin',
};

const sources = {
  niceto: () => 'https://nicetoclub.com/agenda/',
  konex: ({ day }) => `https://www.cckonex.org/agenda/fecha/${day.slice(5, 7)}-${day.slice(0, 4)}/`,
  livepass: ({ ticketUrl }) => ticketUrl,
};

const cleanName = (title) => title
  .replace(/\(\s*\+\s*\d+\s*años\s*\)/i, '')
  .replace(/\s*(?:[-|]|\ben\b)?\s*(?:Humboldt\s*[-|]\s*)?(?:Niceto (?:Club|Bar)|Caf[eé] Berl[ií]n)\s*$/i, '')
  .trim();

function toEntry(source, row, choice) {
  const [day, clock] = row.starts_at.split('T');
  const venueId = venueIds[row.venue];
  if (!venueId) throw new Error(`Sala sin dirección verificada: "${row.venue}" (${row.external_id}). Sumala a venues.ts y a venueIds.`);
  const name = choice.nombre ?? cleanName(row.title);
  const age = choice.edad ?? /\+\s*(\d+)\s*años/i.exec(row.title)?.[1];
  const status = row.status && row.status !== 'scheduled' ? row.status : undefined;
  return {
    id: `${source}-${row.external_id}`.replaceAll(':', '-'),
    source,
    externalId: row.external_id,
    sourceUrl: sources[source]({ day, ticketUrl: row.ticket_url }),
    ticketUrl: row.ticket_url,
    fetchedAt: row.fetched_at,
    name,
    artists: choice.artistas ?? [name],
    venueId,
    day,
    time: clock.slice(0, 5),
    genres: choice.generos,
    ...(age ? { minAge: Number(age) } : {}),
    ...(row.price ? { price: row.price.min } : {}),
    ...(status ? { status } : {}),
    ...(choice.ficha ? { fromTicketPage: true } : {}),
    ...(choice.flyer ? { fromFlyer: true } : {}),
    ...(choice.nota ? { note: choice.nota } : {}),
  };
}

const { incluir, omitir, omitirSiempre } = read('seleccion.json');
const always = omitirSiempre.map((rule) => new RegExp(rule.patron, 'i'));
const previous = existsSync(output)
  ? JSON.parse(/= (\[[\s\S]*\]);\s*$/.exec(readFileSync(output, 'utf8'))[1])
  : [];

const entries = [];
const pending = [];
const seen = new Set();
let skipped = 0;
for (const source of Object.keys(sources)) {
  for (const row of read(`muestras/${source}.json`)) {
    const key = `${source}:${row.external_id}`;
    if (seen.has(key)) throw new Error(`Id repetido: ${key}`);
    seen.add(key);
    if (incluir[key]) entries.push(toEntry(source, row, incluir[key]));
    else if (key in omitir || always.some((rule) => rule.test(row.title))) skipped += 1;
    else pending.push(`${key}\n    ${row.starts_at.slice(0, 16)}  ${row.title}`);
  }
}

// El extractor no abre las fichas ya descartadas ni pasa de un tope: lo que quedó sin abrir también se avisa.
for (const { external_id: id, title, day } of read('muestras/livepass-listado.json')) {
  const key = `livepass:${id}`;
  if (seen.has(key)) continue;
  if (key in omitir || always.some((rule) => rule.test(title))) skipped += 1;
  else pending.push(`${key}\n    ${day}  ${title}${incluir[key] ? ' (elegida, pero no se pudo leer la ficha)' : ' (sin abrir)'}`);
}

// Lo que deja de figurar en la fuente no se da por cancelado: se conserva y se avisa.
const chosen = new Set(Object.keys(incluir));
const today = new Date().toISOString().slice(0, 10);
const missing = previous.filter((old) => chosen.has(`${old.source}:${old.externalId}`) && !seen.has(`${old.source}:${old.externalId}`));
entries.push(...missing.map(({ cover: _, ...old }) => old));
entries.sort((a, b) => `${a.day}${a.time}${a.id}`.localeCompare(`${b.day}${b.time}${b.id}`));

for (const [key, { portada }] of Object.entries(incluir)) {
  if (portada && !isCoverId(portada)) throw new Error(`No existe la portada "${portada}" (${key}). Están en src/data/covers.ts.`);
}
const oldCovers = new Map(previous.map((old) => [old.id, old.cover]));
const covers = assignCovers(entries.map((entry) => ({
  genres: entry.genres,
  fixed: incluir[`${entry.source}:${entry.externalId}`]?.portada,
  previous: oldCovers.get(entry.id),
})));
entries.forEach((entry, i) => { entry.cover = covers[i]; });

const changes = entries.flatMap((entry) => {
  const old = previous.find((p) => p.id === entry.id);
  if (!old) return [];
  const fields = ['day', 'time', 'venueId', 'status', 'minAge'].filter((field) => old[field] !== entry[field]);
  return fields.map((field) => `${entry.name}: ${field} ${old[field] ?? '-'} → ${entry[field] ?? '-'}`);
});

writeFileSync(output, `// Generado por npm run agenda. No editar a mano: los cambios van en agenda/seleccion.json.
import type { AgendaEntry } from './types';

export const agenda: AgendaEntry[] = ${JSON.stringify(entries, null, 2)};
`);

const section = (title, lines) => (lines.length > 0 ? `\n${title}\n${lines.map((line) => `  ${line}`).join('\n')}\n` : '');
process.stdout.write(
  `${entries.length} fechas publicadas, ${skipped} omitidas.\n`
  + section('Cambiaron desde la última vez:', changes)
  + section('Ya no figuran en la fuente, revisar a mano:', missing.filter((m) => m.day >= today).map((m) => `${m.day}  ${m.name}  ${m.sourceUrl}`))
  + section('Sin decidir, no se publican. Sumalas a incluir u omitir en agenda/seleccion.json:', pending),
);
