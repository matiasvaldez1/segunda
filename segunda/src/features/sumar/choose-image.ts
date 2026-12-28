import { getMediaLibraryPermissionsAsync } from 'expo-image-picker';

import { pickFlyer, type FlyerResult } from '@/lib/flyer';

export type ImageChoice = FlyerResult | { status: 'denied' };

/** El selector del sistema no pide permiso; si igual falla, distingue el acceso bloqueado de una imagen dañada. */
export async function chooseImage(): Promise<ImageChoice> {
  const result = await pickFlyer();
  if (result.status !== 'error') return result;
  const permission = await getMediaLibraryPermissionsAsync().catch(() => null);
  return permission?.status === 'denied' ? { status: 'denied' } : result;
}
