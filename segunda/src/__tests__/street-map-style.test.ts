import { version } from 'maplibre-gl/package.json';

import { MAP_VERSION, streetStyle } from '@/components/street-map-style';

test('el worker publicado es el de la versión instalada del mapa', () => {
  expect(MAP_VERSION).toBe(version);
});

test('el mapa solo le pide datos a OpenFreeMap', () => {
  const urls = JSON.stringify(streetStyle({ type: 'FeatureCollection', features: [] })).match(/https?:\/\/[^/"]+/g);
  expect(new Set(urls)).toEqual(new Set(['https://tiles.openfreemap.org']));
});
