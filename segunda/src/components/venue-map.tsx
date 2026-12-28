import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import MapView, { Marker, type MapStyleElement } from 'react-native-maps';

import { colors } from '@/theme';
import type { VenueMapProps } from './venue-map.types';

const CENTER = { latitude: -34.6, longitude: -58.42, latitudeDelta: 0.09, longitudeDelta: 0.09 };

const darkStyle: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#1b1d19' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#acafa9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#101110' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#30322e' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0c1013' }] },
];

/** No pide ni muestra la ubicación del usuario. */
export function VenueMap({ venues = [], selected, onSelectVenue, onPick, interactive = true, style }: VenueMapProps) {
  const map = useRef<MapView>(null);
  const lat = selected?.lat;
  const lng = selected?.lng;
  const region = lat !== undefined && lng !== undefined
    ? { latitude: lat, longitude: lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }
    : CENTER;

  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    map.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 250);
  }, [lat, lng]);

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors.surface }, style]}>
      <MapView
        ref={map}
        style={{ flex: 1 }}
        initialRegion={region}
        userInterfaceStyle="dark"
        customMapStyle={darkStyle}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        loadingBackgroundColor={colors.surface}
        loadingIndicatorColor={colors.sub}
        onPress={(e) => {
          // En iOS tocar un marcador también avisa como toque en el mapa.
          if (e.nativeEvent.action === 'marker-press') return;
          const { latitude, longitude } = e.nativeEvent.coordinate;
          onPick?.({ lat: latitude, lng: longitude });
        }}
      >
        {venues
          .filter((v) => v.lat !== lat || v.lng !== lng)
          .map((v) => (
            <Marker
              key={v.id}
              coordinate={{ latitude: v.lat, longitude: v.lng }}
              title={v.name}
              pinColor="#e9e6da"
              onPress={() => onSelectVenue?.(v)}
            />
          ))}
        {lat !== undefined && lng !== undefined ? (
          <Marker key={`${lat},${lng}`} coordinate={{ latitude: lat, longitude: lng }} pinColor="green" />
        ) : null}
      </MapView>
    </View>
  );
}
