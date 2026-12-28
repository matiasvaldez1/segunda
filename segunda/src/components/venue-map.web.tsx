import { useEffect, useEffectEvent, useId, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { Venue } from '@/data/types';
import { lookForUpdate } from '@/lib/app-version.web';
import { colors, spacing } from '@/theme';
import { Button, IconButton, TextButton } from './button';
import type { Camera, StreetMap } from './street-map';
import { Txt } from './txt';
import type { VenueMapProps } from './venue-map.types';

const NO_VENUES: Venue[] = [];
const LOAD_MS = 20_000;
const ZOOM_BUTTONS_HEIGHT = 140;
/** Con menos ancho los créditos ocupan dos renglones, y los botones van en fila para no tapar el aviso de arriba. */
const ONE_LINE_CREDITS = 330;
/** Aunque la caja se cierre para escribir, el mapa no baja de acá: más chico no puede encuadrar la Ciudad. */
const MIN_CANVAS = 120;
const HELP = 'Flechas para mover el mapa, más y menos para acercar o alejar, Enter para marcar el centro. Las salas conocidas también están en la lista de lugares.';

// Solo las reglas que usa este mapa: la hoja completa de maplibre-gl pesa 70 KB y va en la carga inicial.
const css = `
.maplibregl-map{position:relative;overflow:hidden;width:100%;height:100%;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
.maplibregl-canvas{position:absolute;left:0;top:0}
.maplibregl-canvas:focus-visible{outline:2px solid ${colors.green};outline-offset:-2px}
.maplibregl-canvas-container.maplibregl-interactive{cursor:crosshair}
.maplibregl-canvas-container.maplibregl-interactive,.maplibregl-canvas-container.maplibregl-interactive .maplibregl-canvas{touch-action:none}
.maplibregl-marker{position:absolute;top:0;left:0;will-change:transform}
.maplibregl-ctrl-top-left,.maplibregl-ctrl-top-right,.maplibregl-ctrl-bottom-right{display:none}
.maplibregl-ctrl-bottom-left{position:absolute;left:0;right:0;bottom:0;z-index:2}
.maplibregl-ctrl-attrib{padding:2px 8px;background:${colors.paper};color:${colors.sub};font:11px/16px DMSans-Regular,system-ui,sans-serif}
.maplibregl-ctrl-attrib-button,.maplibregl-attrib-empty{display:none}
.maplibregl-ctrl-attrib a{color:${colors.sub};text-decoration:none}
.maplibregl-ctrl-attrib a:hover{text-decoration:underline}
.segunda-map-cross{display:none;position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px;pointer-events:none;background:linear-gradient(${colors.green},${colors.green}) center/2px 100% no-repeat,linear-gradient(${colors.green},${colors.green}) center/100% 2px no-repeat}
.maplibregl-canvas:focus-visible~.segunda-map-cross{display:block}
`;

type Status = 'loading' | 'ready' | 'failed' | 'unsupported';
type Gap = 'missing' | 'loading' | null;

/** Mapa con calles para el navegador. No pide ni muestra la ubicación del usuario. */
export function VenueMap({
  venues = NO_VENUES, selected = null, onSelectVenue, onPick, onAvailable, interactive = true, style,
}: VenueMapProps) {
  const [status, setStatus] = useState<Status>('loading');
  const [gap, setGap] = useState<Gap>(null);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState({ canZoomIn: true, canZoomOut: true });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const box = useRef<ComponentRef<typeof View>>(null);
  const map = useRef<StreetMap | null>(null);
  const camera = useRef<Camera | null>(null);
  const help = useId();

  const finish = useEffectEvent((next: Status) => {
    setStatus(next);
    if (next !== 'loading') onAvailable?.(next === 'ready');
  });
  const options = useEffectEvent(() => ({ venues, selected, interactive, camera: camera.current }));
  const tap = useEffectEvent((to: { venue: Venue } | { pin: { lat: number; lng: number } }) => {
    if ('venue' in to) onSelectVenue?.(to.venue);
    else onPick?.(to.pin);
  });

  useEffect(() => {
    let closed = false;
    let engine: StreetMap | null = null;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      if (engine) camera.current = engine.camera();
      engine?.remove();
      map.current = null;
    };
    const fail = (next: Status = 'failed') => {
      if (closed) return;
      close();
      finish(next);
    };
    const timer = setTimeout(fail, LOAD_MS);
    import('./street-map').then(({ createStreetMap, isUnsupported }) => {
      if (closed) return;
      try {
        engine = createStreetMap({
          ...options(),
          container: box.current as unknown as HTMLElement,
          label: 'Mapa para marcar el lugar',
          describedBy: help,
          onReady: () => {
            clearTimeout(timer);
            finish('ready');
          },
          // El mapa avisa desde adentro de sus propios eventos: se desarma después.
          onFail: () => queueMicrotask(fail),
          onIncomplete: () => setGap('missing'),
          onBlind: () => setGap((now) => now ?? 'loading'),
          onSettled: (incomplete) => setGap(incomplete ? 'missing' : null),
          onTap: tap,
          onZoom: setZoom,
        });
        map.current = engine;
      } catch (error) {
        fail(isUnsupported(error) ? 'unsupported' : 'failed');
      }
    }).catch(() => {
      // Puede ser que ese archivo ya no exista porque se publicó otra versión.
      if (!closed) lookForUpdate();
      fail();
    });
    return close;
  }, [attempt, help]);

  useEffect(() => map.current?.setVenues(venues), [venues]);
  const lat = selected?.lat;
  const lng = selected?.lng;
  useEffect(() => map.current?.setSelected(lat === undefined || lng === undefined ? null : { lat, lng }), [lat, lng]);

  const retry = () => {
    setStatus('loading');
    setGap(null);
    setAttempt((n) => n + 1);
  };
  const retryable = status === 'failed' || gap === 'missing';
  const onOnline = useEffectEvent(retry);
  useEffect(() => {
    if (!retryable) return;
    const listener = () => onOnline();
    window.addEventListener('online', listener);
    return () => window.removeEventListener('online', listener);
  }, [retryable]);

  const narrow = size.width < ONE_LINE_CREDITS;
  const down = status === 'failed' || status === 'unsupported';
  return (
    <View
      testID="venue-map"
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      style={[{ minHeight: 160, backgroundColor: colors.surface, overflow: 'hidden' }, style]}
    >
      <style>{css}</style>
      <span id={help} hidden>{HELP}</span>
      {down ? null : <View key={attempt} ref={box} style={{ position: 'absolute', inset: 0, minHeight: MIN_CANVAS, visibility: status === 'ready' ? 'visible' : 'hidden' } as object} />}
      {status === 'loading' ? (
        <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
          <ActivityIndicator color={colors.sub} />
          <Txt variant="small" color="sub">Cargando el mapa</Txt>
        </View>
      ) : null}
      {down ? (
        <View
          accessibilityRole="alert"
          testID="venue-map-down"
          style={{ flex: 1, justifyContent: 'center', alignItems: 'flex-start', gap: spacing.sm, paddingHorizontal: spacing.lg }}
        >
          <Txt variant="heading">No pudimos mostrar el mapa</Txt>
          <Txt color="sub">
            {status === 'failed' ? 'Revisá la conexión y probá de nuevo.' : 'Este navegador no puede dibujarlo.'}
          </Txt>
          {status === 'failed' ? <Button label="Reintentar" variant="secondary" onPress={retry} style={{ marginTop: spacing.xs }} /> : null}
        </View>
      ) : null}
      {status === 'ready' && gap ? (
        <View
          accessibilityRole="alert"
          style={{
            position: 'absolute', top: 0, left: 0, right: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center',
            gap: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.lg, backgroundColor: colors.pressed,
          }}
        >
          <Txt variant="small" style={{ flex: 1 }}>
            {gap === 'missing' ? 'Faltan calles en esta parte del mapa.' : 'Esperá a que se vean las calles para marcar.'}
          </Txt>
          {gap === 'missing' ? <TextButton label="Reintentar" color="green" onPress={retry} /> : null}
        </View>
      ) : null}
      {status === 'ready' && interactive && size.height >= ZOOM_BUTTONS_HEIGHT ? (
        <View style={{ position: 'absolute', right: spacing.sm, borderRadius: 22, backgroundColor: colors.pressed, ...(narrow ? { bottom: 44, flexDirection: 'row' } : { bottom: spacing.xl }) }}>
          <IconButton icon="plus" label="Acercar" disabled={!zoom.canZoomIn} onPress={() => map.current?.zoom(1)} />
          <IconButton icon="minus" label="Alejar" disabled={!zoom.canZoomOut} onPress={() => map.current?.zoom(-1)} />
        </View>
      ) : null}
    </View>
  );
}
