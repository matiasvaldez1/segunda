const ENTRY = /src="([^"]*)\/_expo\/static\/js\/web\/entry-([0-9a-f]+)\.js"/;

/** Cada exportación cambia el nombre del archivo principal: alcanza con mirar cuál pide la página. */
export function readEntry(html: string): { base: string; version: string } | null {
  const [, base, version] = ENTRY.exec(html) ?? [];
  return base !== undefined && version ? { base, version } : null;
}
