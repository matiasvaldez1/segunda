import { basePath } from '@/lib/app-version';

export const pageLink = () => `${window.location.origin}${basePath()}/`;

/** `false` si el navegador no deja copiar: hay que mostrar el enlace. */
export async function copyLink(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(pageLink());
    return true;
  } catch {
    return false;
  }
}
