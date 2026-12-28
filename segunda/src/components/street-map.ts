import {
  addProtocol, AttributionControl, GPUInitializationError, Map as GLMap, Marker, Point, setWorkerUrl,
  type GeoJSONSource, type LngLatBoundsLike, type LngLatLike, type MapGeoJSONFeature, type Tile,
} from 'maplibre-gl';

import type { Venue } from '@/data/types';
import { CABA, isInCaba } from '@/data/venues';
import { colors } from '@/theme';
import { CLUSTER_LAYER, LETTERS, MAP_VERSION, ROAD_LAYERS, STREETS, streetStyle, VENUE_LAYER, VENUES } from './street-map-style';
import type { Coordinate } from './venue-map.types';

// Un archivo propio, no un blob: así alcanza con `worker-src 'self'`.
const WORKER = `${process.env.EXPO_BASE_URL ?? ''}/mapa/maplibre-worker-${MAP_VERSION}.js`;
const CITY: LngLatBoundsLike = [[CABA.west, CABA.south], [CABA.east, CABA.north]];
// Al norte y al sur sobra margen para que la Ciudad entre entera en un mapa alto y angosto.
const LIMITS: LngLatBoundsLike = [[CABA.west - 0.13, CABA.south - 0.14], [CABA.east + 0.13, CABA.north + 0.14]];
const CLOSE = 15.5;
const TOUCH = 22;
const STREET_TOUCH = 60;
const DOUBLE_TAP_MS = 350;
const CONTEXT_MS = 4000;
const LETTERS_MS = 6000;

// El mapa entero espera a las letras. Si tardan, este corte hace que MapLibre las dibuje con las del teléfono.
addProtocol(LETTERS, async ({ url }) => {
  const response = await fetch(url.replace(`${LETTERS}:`, 'https:'), { signal: AbortSignal.timeout(LETTERS_MS) });
  if (!response.ok) throw new Error(`Letras: ${response.status}`);
  return { data: await response.arrayBuffer() };
});

export type Camera = { center: LngLatLike; zoom: number };

export type StreetMapOptions = {
  container: HTMLElement;
  venues: Venue[];
  selected: Coordinate | null;
  camera: Camera | null;
  interactive: boolean;
  label: string;
  describedBy: string;
  onReady: () => void;
  onFail: () => void;
  /** Hay mosaicos que no llegaron */
  onIncomplete: () => void;
  /** Se tocó donde todavía no se ven calles */
  onBlind: () => void;
  /** Terminó de pedir y dibujar lo que se ve. `incomplete` si falta algún mosaico */
  onSettled: (incomplete: boolean) => void;
  onTap: (tap: { venue: Venue } | { pin: Coordinate }) => void;
  onZoom: (limits: { canZoomIn: boolean; canZoomOut: boolean }) => void;
};

export type StreetMap = {
  setVenues: (venues: Venue[]) => void;
  setSelected: (selected: Coordinate | null) => void;
  zoom: (direction: 1 | -1) => void;
  camera: () => Camera;
  remove: () => void;
};

export const isUnsupported = (error: unknown) => error instanceof GPUInitializationError;

const collection = (venues: Venue[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: venues.map(({ id, name, lat, lng }) => ({
    type: 'Feature',
    properties: { id, name },
    geometry: { type: 'Point', coordinates: [lng, lat] },
  })),
});

const without = (venues: Venue[], at: Coordinate | null) =>
  at ? venues.filter((v) => v.lat !== at.lat || v.lng !== at.lng) : venues;

function pinElement() {
  const element = document.createElement('div');
  element.setAttribute('aria-hidden', 'true');
  element.dataset.testid = 'venue-map-pin';
  element.style.pointerEvents = 'none';
  element.innerHTML = `<svg width="34" height="42" viewBox="0 0 34 42" style="display:block"><path d="M17 41C9 30 2 24.5 2 16.5a15 15 0 0 1 30 0C32 24.5 25 30 17 41Z" fill="${colors.green}" stroke="${colors.paper}" stroke-width="2"/><circle cx="17" cy="16.5" r="5" fill="${colors.onGreen}"/></svg>`;
  return element;
}

export function createStreetMap({
  container, venues, selected, camera, interactive, label, describedBy, onReady, onFail, onIncomplete, onBlind, onSettled, onTap, onZoom,
}: StreetMapOptions): StreetMap {
  setWorkerUrl(WORKER);
  let known = venues;
  let point = selected;
  let pin: Marker | null = null;
  let ready = false;
  const failed = new Set<Tile>();
  let target: Camera | null = null;
  let size = { width: container.clientWidth, height: container.clientHeight };
  let touched = camera !== null || selected !== null;
  let lastTap = -Infinity;
  let lostContext: ReturnType<typeof setTimeout> | undefined;

  const fit = { padding: { top: 8, right: 8, bottom: 28, left: 8 } };
  const start = camera ?? (selected ? { center: selected, zoom: CLOSE } : null);
  const map = new GLMap({
    container,
    style: streetStyle(collection(without(known, point))),
    ...(start ?? { bounds: CITY, fitBoundsOptions: fit }),
    maxBounds: LIMITS,
    maxZoom: 19,
    maxPitch: 0,
    interactive,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    // Dos toques seguidos son dos puntos, no un acercamiento.
    doubleClickZoom: false,
    boxZoom: false,
    attributionControl: false,
    locale: { 'Map.Title': label },
  });
  map.touchZoomRotate?.disableRotation();
  map.keyboard?.disableRotation();
  // La atribución la manda el propio servicio con sus datos.
  map.addControl(new AttributionControl({ compact: false }), 'bottom-left');

  const canvas = map.getCanvas();
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-describedby', describedBy);
  canvas.dataset.testid = 'venue-map-surface';
  const cross = document.createElement('div');
  cross.className = 'segunda-map-cross';
  map.getCanvasContainer().append(cross);

  const around = ({ x, y }: Point, margin: number): [Point, Point] => [new Point(x - margin, y - margin), new Point(x + margin, y + margin)];
  const hasStreets = (area?: [Point, Point]) => map.queryRenderedFeatures(area, { layers: ROAD_LAYERS }).length > 0;
  /** Llegó algo del servicio, aunque justo en lo que se ve no haya calles: de muy cerca entra una sola manzana, y en el río, ninguna. */
  const hasData = () => ['transportation', 'water'].some((sourceLayer) => map.querySourceFeatures(STREETS, { sourceLayer }).length > 0);
  /** Al salir de la vista, MapLibre descarta el mosaico que falló y lo vuelve a pedir si hace falta. */
  const isIncomplete = () => {
    for (const tile of failed) if (tile.aborted || tile.state !== 'errored') failed.delete(tile);
    return failed.size > 0;
  };
  const move = (to: Camera) => {
    target = to;
    touched = true;
    map.easeTo({ ...to, duration: 250 });
  };

  const drawPin = () => {
    if (!point) {
      pin?.remove();
      pin = null;
      return;
    }
    if (pin) pin.setLngLat(point);
    else pin = new Marker({ element: pinElement(), anchor: 'bottom' }).setLngLat(point).addTo(map);
  };

  const pinInView = () => {
    if (!point) return false;
    const { x, y } = map.project(point);
    return x > 24 && x < container.clientWidth - 24 && y > 44 && y < container.clientHeight - 40;
  };

  const showPoint = () => {
    if (!point) return;
    // Afuera no hay nada para corregir de cerca, y sobre el río no quedarían referencias.
    const inside = isInCaba(point.lat, point.lng);
    if (pinInView() && (!inside || map.getZoom() >= CLOSE - 1)) return;
    move({ center: point, zoom: inside ? Math.max(map.getZoom(), CLOSE) : map.getZoom() });
  };

  /** MapLibre conserva el centro y el dibujo saltaría: queda fijo el borde de arriba, salvo que el punto ya esté en el centro. */
  const keepTop = (before: typeof size) => {
    if (!point || size.width !== before.width || size.height === before.height) return;
    const middle = new Point(size.width / 2, size.height / 2);
    if (map.project(point).dist(middle) < 1) return;
    map.jumpTo({ center: map.unproject([middle.x, size.height - before.height / 2]) });
  };

  const openCluster = async (feature: MapGeoJSONFeature) => {
    const [lng, lat] = (feature.geometry as GeoJSON.Point).coordinates as [number, number];
    try {
      const zoom = await map.getSource<GeoJSONSource>(VENUES)!.getClusterExpansionZoom(feature.properties.cluster_id);
      move({ center: [lng, lat], zoom: Math.min(Math.max(zoom + 0.3, map.getZoom() + 1.5), 19) });
    } catch {
      // La pantalla se cerró o cambió la lista mientras tanto.
    }
  };

  const tapAt = (at: Point) => {
    const now = Date.now();
    if (!ready || target || now - lastTap < DOUBLE_TAP_MS) return;
    lastTap = now;
    const distance = (f: MapGeoJSONFeature) =>
      map.project((f.geometry as GeoJSON.Point).coordinates as [number, number]).dist(at);
    const nearest = map
      .queryRenderedFeatures(around(at, TOUCH), { layers: [VENUE_LAYER, CLUSTER_LAYER] })
      .sort((a, b) => distance(a) - distance(b))[0];
    if (nearest?.properties.cluster) return void openCluster(nearest);
    const venue = nearest && known.find((v) => v.id === nearest.properties.id);
    if (venue) return onTap({ venue });
    if (!hasStreets(around(at, STREET_TOUCH)) && (isIncomplete() || !map.areTilesLoaded())) return onBlind();
    const { lat, lng } = map.unproject(at);
    onTap({ pin: { lat, lng } });
  };

  const reportZoom = () => {
    const zoom = map.getZoom();
    onZoom({ canZoomIn: zoom < map.getMaxZoom() - 0.01, canZoomOut: zoom > map.getMinZoom() + 0.01 });
  };

  map.on('click', (e) => tapAt(e.point));
  canvas.addEventListener('keydown', (e) => {
    if (!interactive || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    if (!e.repeat) tapAt(map.project(map.getCenter()));
  });
  map.on('moveend', () => {
    target = null;
  });
  map.on('zoomend', reportZoom);
  map.on('movestart', (e) => {
    if (e.originalEvent) touched = true;
  });
  map.on('resize', () => {
    if (!touched) map.fitBounds(CITY, { ...fit, animate: false });
    const before = size;
    const pending = target;
    size = { width: container.clientWidth, height: container.clientHeight };
    if (!ready) return;
    keepTop(before);
    if (pending) move(pending);
    else showPoint();
  });
  map.on('idle', () => {
    if (ready) onSettled(isIncomplete());
  });
  map.on('load', () => {
    if (!hasData()) return onFail();
    ready = true;
    reportZoom();
    onReady();
    if (isIncomplete()) onIncomplete();
  });
  map.on('error', (event) => {
    const { sourceId, tile } = event as typeof event & { sourceId?: string; tile?: Tile };
    if (sourceId !== undefined && sourceId !== STREETS) return;
    if (!tile) {
      if (!ready) onFail();
      return;
    }
    failed.add(tile);
    if (ready) onIncomplete();
  });
  map.on('webglcontextlost', () => {
    lostContext = setTimeout(onFail, CONTEXT_MS);
  });
  map.on('webglcontextrestored', () => clearTimeout(lostContext));
  drawPin();

  return {
    setVenues(next) {
      if (next === known) return;
      known = next;
      map.getSource<GeoJSONSource>(VENUES)?.setData(collection(without(known, point)));
    },
    setSelected(next) {
      if (next?.lat === point?.lat && next?.lng === point?.lng) return;
      point = next;
      if (next) touched = true;
      map.getSource<GeoJSONSource>(VENUES)?.setData(collection(without(known, point)));
      drawPin();
      showPoint();
    },
    zoom(direction) {
      touched = true;
      map.easeTo({ zoom: map.getZoom() + direction, duration: 200, ...(point && pinInView() ? { around: point } : null) });
    },
    camera: () => ({ center: map.getCenter(), zoom: map.getZoom() }),
    remove() {
      clearTimeout(lostContext);
      map.remove();
    },
  };
}
