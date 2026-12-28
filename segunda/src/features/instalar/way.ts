export type InstallWay =
  | 'ios'
  | 'android'
  /** Navegador interno de otra app: desde ahí no se puede instalar */
  | 'ios-embedded'
  | 'android-embedded';

const EMBEDDED = /Instagram|FBAN|FBAV|FB_IAB|Threads|Barcelona|musical_ly|BytedanceWebview|TikTok|Twitter|LinkedInApp|Snapchat|Pinterest|Line\/|GSA\//;

/** Cómo se agrega al inicio en este navegador, o `null` en una computadora. */
export function installWay({ ua, touchPoints }: { ua: string; touchPoints: number }): InstallWay | null {
  // El iPad se presenta como una Mac con pantalla táctil.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) {
    return EMBEDDED.test(ua) || !/Safari\//.test(ua) ? 'ios-embedded' : 'ios';
  }
  if (/Android/.test(ua)) return EMBEDDED.test(ua) || /; wv\)/.test(ua) ? 'android-embedded' : 'android';
  return null;
}

/** Abre la página en Chrome desde otra app de Android. Sin Chrome, vuelve a la misma página. */
export function chromeIntent(link: string): string {
  const { protocol, host, pathname } = new URL(link);
  return `intent://${host}${pathname}#Intent;scheme=${protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(link)};end`;
}
