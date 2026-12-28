import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { keepFlyer } from './flyer-files';
import { whiteBackground } from './white-background';

export type FlyerResult = { status: 'ok'; uri: string; ratio: number } | { status: 'cancelled' } | { status: 'error' };

const MAX_SIDE = 1200;

/** Abre la galería y vuelve a codificar la imagen: baja el peso y descarta los metadatos. */
export async function pickFlyer(): Promise<FlyerResult> {
  try {
    const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], exif: false });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return { status: 'cancelled' };
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > MAX_SIDE) {
      context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    }
    const image = await context.renderAsync();
    whiteBackground(image);
    const web = process.env.EXPO_OS === 'web';
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: web });
    const ratio = saved.width / saved.height;
    // En el navegador las URI temporales no sobreviven a una recarga.
    if (web && saved.base64) return { status: 'ok', uri: toDataUri(saved.base64), ratio };
    return { status: 'ok', uri: await keepFlyer(saved.uri).catch(() => saved.uri), ratio };
  } catch {
    return { status: 'error' };
  }
}

const toDataUri = (base64: string) => (base64.startsWith('data:') ? base64 : `data:image/jpeg;base64,${base64}`);
