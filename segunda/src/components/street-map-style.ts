import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

import { CITY_LIMIT } from '@/data/venues';
import { colors } from '@/theme';

/** La de maplibre-gl instalada: es parte del nombre del archivo en public/mapa. */
export const MAP_VERSION = '6.23.1';
export const STREETS = 'calles';
export const VENUES = 'salas';
export const CLUSTER_LAYER = 'grupos';
export const VENUE_LAYER = 'salas';
/** El servicio y todo lo que se le pide: mosaicos y letras, sin clave. */
const SERVICE = 'https://tiles.openfreemap.org';
/** Protocolo propio: las letras se piden igual, pero con un tiempo máximo (street-map.ts). */
export const LETTERS = 'letras';

const VENUE_DOT = '#e9e6da';
const land = colors.surface;
const water = '#0c1013';
const regular = ['Noto Sans Regular'];
const bold = ['Noto Sans Bold'];
const name: ExpressionSpecification = ['coalesce', ['get', 'name:es'], ['get', 'name']];

const kinds = (...values: string[]): FilterSpecification => ['match', ['get', 'class'], values, true, false];
const width = (...stops: number[]): ExpressionSpecification =>
  ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as ExpressionSpecification;

const road = (id: string, classes: string[], color: string, stops: number[], minzoom = 0): LayerSpecification => ({
  id,
  type: 'line',
  source: STREETS,
  'source-layer': 'transportation',
  minzoom,
  filter: kinds(...classes),
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: { 'line-color': color, 'line-width': width(...stops) },
});

const roads = [
  road('calle-menor', ['minor', 'service'], '#3b3e37', [12, 0.4, 14, 1.6, 16, 6, 19, 28], 12),
  road('calle-media', ['tertiary', 'secondary'], '#4a4d45', [10, 0.5, 13, 1.8, 16, 9, 19, 36], 10),
  road('avenida', ['primary', 'trunk'], '#62665b', [9, 0.7, 13, 2.8, 16, 12, 19, 44]),
  road('autopista', ['motorway'], '#70746a', [9, 1, 13, 3, 16, 12, 19, 40]),
];
export const ROAD_LAYERS = roads.map(({ id }) => id);

const streetName = (id: string, classes: string[], minzoom: number): LayerSpecification => ({
  id,
  type: 'symbol',
  source: STREETS,
  'source-layer': 'transportation_name',
  minzoom,
  filter: kinds(...classes),
  layout: {
    'symbol-placement': 'line',
    'symbol-spacing': 260,
    'text-field': name,
    'text-font': regular,
    'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 13, 19, 16],
    'text-padding': 4,
  },
  paint: { 'text-color': '#d6d8d0', 'text-halo-color': colors.paper, 'text-halo-width': 1.4 },
});

const placeName = (id: string, classes: string[], minzoom: number, maxzoom: number): LayerSpecification => ({
  id,
  type: 'symbol',
  source: STREETS,
  'source-layer': 'place',
  minzoom,
  maxzoom,
  filter: kinds(...classes),
  layout: { 'text-field': name, 'text-font': regular, 'text-size': 12, 'text-max-width': 7, 'text-padding': 8 },
  paint: { 'text-color': colors.sub, 'text-halo-color': colors.paper, 'text-halo-width': 1.4 },
});

const ring = CITY_LIMIT.map(([lat, lng]) => [lng, lat]);
const outside: GeoJSON.Feature = {
  type: 'Feature',
  properties: {},
  geometry: { type: 'Polygon', coordinates: [[[-60, -36], [-57, -36], [-57, -33], [-60, -33], [-60, -36]], [...ring, ring[0]!]] },
};

/** Capas propias sobre los datos de OpenFreeMap (esquema OpenMapTiles), con los colores de la app. */
export const streetStyle = (venues: GeoJSON.FeatureCollection): StyleSpecification => ({
  version: 8,
  glyphs: `${SERVICE.replace('https', LETTERS)}/fonts/{fontstack}/{range}.pbf`,
  sources: {
    [STREETS]: { type: 'vector', url: `${SERVICE}/planet` },
    [VENUES]: { type: 'geojson', data: venues, cluster: true, clusterRadius: 34, clusterMaxZoom: 17 },
    afuera: { type: 'geojson', data: outside },
  },
  layers: [
    { id: 'fondo', type: 'background', paint: { 'background-color': land } },
    { id: 'verde', type: 'fill', source: STREETS, 'source-layer': 'landuse', filter: kinds('park', 'cemetery', 'pitch'), paint: { 'fill-color': '#1f241d' } },
    { id: 'pasto', type: 'fill', source: STREETS, 'source-layer': 'landcover', filter: kinds('grass', 'wood'), paint: { 'fill-color': '#1f241d' } },
    { id: 'agua', type: 'fill', source: STREETS, 'source-layer': 'water', paint: { 'fill-color': water } },
    { id: 'edificios', type: 'fill', source: STREETS, 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#22241f', 'fill-outline-color': '#2a2c27' } },
    { id: 'tren', type: 'line', source: STREETS, 'source-layer': 'transportation', minzoom: 12, filter: kinds('rail'), paint: { 'line-color': '#3a3d37', 'line-width': 1, 'line-dasharray': [4, 3] } },
    road('senda', ['path', 'track'], '#2c2e2a', [14, 0.5, 19, 5], 14),
    ...roads,
    { id: 'afuera', type: 'fill', source: 'afuera', paint: { 'fill-color': colors.paper, 'fill-opacity': 0.6 } },
    { id: 'limite', type: 'line', source: 'afuera', paint: { 'line-color': colors.outline, 'line-width': 1, 'line-opacity': 0.6 } },
    { id: 'altura', type: 'symbol', source: STREETS, 'source-layer': 'housenumber', minzoom: 17, layout: { 'text-field': ['get', 'housenumber'], 'text-font': regular, 'text-size': 11 }, paint: { 'text-color': colors.placeholder } },
    streetName('nombre-calle', ['minor', 'service'], 14.5),
    streetName('nombre-media', ['tertiary', 'secondary'], 13),
    streetName('nombre-avenida', ['primary', 'trunk', 'motorway'], 12),
    placeName('barrio', ['neighbourhood', 'quarter', 'suburb'], 11, 15),
    placeName('localidad', ['town', 'city'], 0, 11),
    {
      id: CLUSTER_LAYER,
      type: 'circle',
      source: VENUES,
      filter: ['has', 'point_count'],
      paint: {
        'circle-radius': ['step', ['get', 'point_count'], 13, 10, 16],
        'circle-color': colors.pressed,
        'circle-stroke-color': VENUE_DOT,
        'circle-stroke-width': 1.5,
      },
    },
    {
      id: 'grupos-cantidad',
      type: 'symbol',
      source: VENUES,
      filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': bold, 'text-size': 13, 'text-allow-overlap': true },
      paint: { 'text-color': colors.ink },
    },
    {
      id: VENUE_LAYER,
      type: 'circle',
      source: VENUES,
      filter: ['!', ['has', 'point_count']],
      paint: { 'circle-radius': 7, 'circle-color': VENUE_DOT, 'circle-stroke-color': colors.paper, 'circle-stroke-width': 2 },
    },
    {
      id: 'salas-nombre',
      type: 'symbol',
      source: VENUES,
      minzoom: 13.5,
      filter: ['!', ['has', 'point_count']],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': bold,
        'text-size': 13,
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
        'text-radial-offset': 0.9,
        'text-max-width': 9,
      },
      paint: { 'text-color': colors.ink, 'text-halo-color': colors.paper, 'text-halo-width': 1.6 },
    },
  ],
});
