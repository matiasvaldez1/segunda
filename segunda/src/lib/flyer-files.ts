import { Directory, File, Paths } from 'expo-file-system';

const FOLDER = 'flyers';
const folder = () => new Directory(Paths.document, FOLDER);

/** Pasa la imagen de la caché, que el sistema puede vaciar, a los documentos de la app. Devuelve una ruta relativa: la absoluta cambia al actualizar. */
export async function keepFlyer(uri: string): Promise<string> {
  const name = `${Date.now()}.jpg`;
  folder().create({ idempotent: true, intermediates: true });
  await new File(uri).copy(new File(folder(), name));
  return `${FOLDER}/${name}`;
}

export const flyerUri = (saved: string): string =>
  saved.startsWith(`${FOLDER}/`) ? new File(Paths.document, saved).uri : saved;

/** Borra las imágenes que ya no usa ninguna fecha ni el borrador. */
export function pruneFlyers(used: (string | null)[]): void {
  try {
    if (!folder().exists) return;
    for (const file of folder().list()) {
      if (!used.includes(`${FOLDER}/${file.name}`)) file.delete();
    }
  } catch {
    // Se vuelve a intentar en el próximo inicio.
  }
}
