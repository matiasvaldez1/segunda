import { flyerHeight } from '@/components';
import { covers } from '@/components/covers';
import { genres } from '@/data/catalog';
import { assignCovers, coverIds, coverOptions, coversFor, pickCover } from '@/data/covers';
import { agendaGigs, suggestCover } from '@/data/gigs';
import type { GenreId } from '@/data/types';
import { plain } from '@/lib/text';
import { draftCover } from '@/store';
import { STORAGE_KEY, VERSION } from '@/store/persistence';
import { draft, memoryStorage, setup } from './helpers';

const slot = (...list: GenreId[]) => ({ genres: list });
const sent = async (store: Awaited<ReturnType<typeof setup>>) => {
  const result = store.actions.submitGig();
  if (result.status !== 'submitted') throw new Error(result.status);
  return result.gigId;
};

describe('serie', () => {
  test('cada portada tiene dibujo, un nombre propio y géneros', () => {
    expect(Object.keys(covers).sort()).toEqual([...coverIds].sort());
    expect(new Set(coverOptions.map((c) => c.label)).size).toBe(coverOptions.length);
    expect(coverOptions.every((c) => c.genres.length > 0)).toBe(true);
    // El servidor acepta solo minúsculas, de 2 a 20.
    for (const id of coverIds) expect(id).toMatch(/^[a-z]{2,20}$/);
  });

  test.each(genres.map((g) => g.value))('%s tiene al menos tres, así dos vecinas nunca repiten', (genre) => {
    expect(coversFor([genre]).length).toBeGreaterThanOrEqual(3);
  });
});

describe('reparto', () => {
  test('manda el primer género y los otros desempatan', () => {
    expect(assignCovers([slot('rock', 'indie'), slot('folk', 'pop'), slot('rock', 'experimental'), slot('post-punk', 'electronica')]))
      .toEqual(['guitarra', 'pandereta', 'amplificador', 'sintetizador']);
    for (const id of coversFor(['rock', 'folk'])) expect(coversFor(['rock'])).toContain(id);
  });

  test('una tira larga del mismo género no repite en fechas seguidas', () => {
    for (const { value } of genres) {
      const result = assignCovers(Array.from({ length: 20 }, () => slot(value)));
      expect(result.some((id, i) => id === result[i + 1])).toBe(false);
    }
  });

  test('sumar una fecha no cambia las que ya estaban', () => {
    const before = assignCovers([slot('indie'), slot('punk'), slot('indie', 'rock')]);
    const again = before.map((previous, i) => ({ ...[slot('indie'), slot('punk'), slot('indie', 'rock')][i]!, previous }));
    expect(assignCovers([again[0]!, slot('indie'), again[1]!, again[2]!])).toEqual([before[0], expect.any(String), before[1], before[2]]);
  });

  test('una anterior que ya no corresponde se cambia, y la fijada a mano queda', () => {
    expect(assignCovers([{ ...slot('rock'), previous: 'bombo' }, { ...slot('rock'), previous: 'parlante' }])).not.toContain('bombo');
    const [first, second] = assignCovers([{ ...slot('rock'), previous: 'publico' }, { ...slot('folk'), fixed: 'publico' }]);
    expect(second).toBe('publico');
    expect(first).not.toBe('publico');
  });
});

describe('fechas cargadas a mano', () => {
  test('usa los géneros de la primera banda conocida, o una general', () => {
    expect(coversFor(['shoegaze', 'indie'])).toContain(suggestCover('Noche nueva', ['Nadie', 'FIN DEL MUNDO'], 0));
    expect(suggestCover('Feli Colina + Otra', [], 5)).toBe(suggestCover('Feli Colina', [], 9));
    expect([0, 1, 2].map((seed) => suggestCover('Humedad Relativa', [], seed))).toEqual(['publico', 'banda', 'guitarra']);
    expect(pickCover([], 4)).toBe(pickCover([], 4));
  });

  test('la elegida sobrevive a recargar, se envía, y vuelve al corregir una rechazada', async () => {
    const storage = memoryStorage();
    const store = await setup({ storage });
    store.actions.updateDraft(draft({ imageUri: null, cover: 'vinilo' }));
    await store.flush();
    const reopened = await setup({ storage, withProfile: false });
    expect(reopened.getState().draft.cover).toBe('vinilo');
    const id = await sent(reopened);
    reopened.actions.resolveSubmission(id, 'rejected');
    await reopened.flush();
    const again = await setup({ storage, withProfile: false });
    expect(again.getState().ownGigs[0]).toMatchObject({ image: { kind: 'cover', key: 'vinilo' } });
    expect(flyerHeight(again.getState().ownGigs[0]!)).toBeNull();
    again.actions.editSubmission(id);
    expect(again.getState().draft).toMatchObject({ imageUri: null, cover: 'vinilo' });
  });

  test('la elegida viaja con la imagen y vuelve al corregir y quitarla', async () => {
    const storage = memoryStorage();
    const store = await setup({ storage });
    store.actions.updateDraft(draft({ cover: 'bombo' }));
    const id = await sent(store);
    store.actions.resolveSubmission(id, 'rejected');
    await store.flush();
    const again = await setup({ storage, withProfile: false });
    again.actions.editSubmission(id);
    expect(again.getState().draft).toMatchObject({ imageUri: expect.any(String), cover: 'bombo' });
    again.actions.updateDraft({ imageUri: null, imageRatio: null });
    expect(draftCover(again.getState())).toBe('bombo');
  });

  test('una imagen guardada con una portada que ya no existe no se pierde', async () => {
    const store = await setup();
    store.actions.updateDraft(draft());
    await sent(store);
    const state = JSON.parse(JSON.stringify(store.getState()));
    state.ownGigs[0].image.cover = 'petalos';
    const opened = await setup({ storage: memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: VERSION, state }) }), withProfile: false });
    expect(opened.getState().ownGigs[0]!.image).toEqual({ kind: 'uri', uri: state.ownGigs[0].image.uri });
  });

  test('una banda sola en la agenda lleva la misma portada al cargarla a mano', () => {
    for (const gig of agendaGigs.filter((g) => g.artists.length === 1)) {
      const first = agendaGigs.find((g) => g.artists.length === 1 && plain(g.artists[0]!) === plain(gig.artists[0]!))!;
      expect({ kind: 'cover', key: suggestCover('', gig.artists, 0) }).toEqual(first.image);
    }
  });

  test('si hay imagen, gana la imagen', async () => {
    const store = await setup();
    store.actions.updateDraft(draft({ cover: 'vinilo' }));
    await sent(store);
    expect(store.getState().ownGigs[0]!.image).toMatchObject({ kind: 'uri' });
  });

  test('lo guardado antes de las portadas, o con una que ya no existe, sigue abriendo', async () => {
    const store = await setup();
    store.actions.updateDraft(draft({ imageUri: null }));
    await sent(store);
    store.actions.updateDraft(draft({ name: 'A medio cargar' }));
    const state = JSON.parse(JSON.stringify(store.getState()));
    const [gig] = state.ownGigs;
    delete state.draft.cover;
    state.ownGigs = [{ ...gig, image: null }, { ...gig, id: 'own-90', image: { kind: 'cover', key: 'petalos' } }];
    const old = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: VERSION, state }) });
    const opened = await setup({ storage: old, withProfile: false });
    expect(opened.getStartup()).toBe('ready');
    expect(opened.getState().draft).toMatchObject({ name: 'A medio cargar', cover: null });
    expect(opened.getState().ownGigs.map((g) => g.image)).toEqual([null, null]);
  });
});
