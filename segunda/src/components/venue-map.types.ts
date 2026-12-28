import type { StyleProp, ViewStyle } from 'react-native';
import type { Venue } from '@/data/types';

export type Coordinate = { lat: number; lng: number };

export type VenueMapProps = {
  /** Salas conocidas, cada una con su marcador */
  venues?: Venue[];
  /** Punto elegido, resaltado */
  selected?: Coordinate | null;
  onSelectVenue?: (venue: Venue) => void;
  /** Si está, tocar el mapa marca un lugar */
  onPick?: (coordinate: Coordinate) => void;
  /** Solo en web: false si el mapa no se puede mostrar, true cuando ya se puede marcar */
  onAvailable?: (available: boolean) => void;
  /** false para una vista fija dentro de una pantalla con scroll */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
};
