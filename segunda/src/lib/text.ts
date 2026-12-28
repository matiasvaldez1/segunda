export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Falso si solo hay espacios o caracteres invisibles, como el espacio de ancho cero. */
export const hasVisibleText = (text: string): boolean => /[^\s\p{Cc}\p{Cf}\p{M}\u115f\u1160\u2800\u3164\uffa0]/u.test(text);

export const hasLetterOrNumber = (text: string): boolean => /[\p{L}\p{N}]/u.test(text);

export function tokens(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !['de', 'del', 'el', 'la', 'los', 'las', 'en', 'con', 'the', 'club', 'teatro'].includes(t));
}

const SHORT: Record<string, string> = {
  av: 'avenida', avda: 'avenida', cc: 'centro cultural', cnel: 'coronel', gral: 'general', pje: 'pasaje', sta: 'santa',
};

/** Para buscar: sin signos y con las abreviaturas de calles y salas completas. "J.J." y "JJ" quedan iguales. */
export function plain(text: string): string {
  return fold(text)
    .replace(/\b([a-z])\.(?=[a-z]\b|\s|$)/g, '$1')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => SHORT[word] ?? word)
    .join(' ');
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length]!;
}

/** Iguales o con un error de tipeo; dos en palabras largas. Los números tienen que coincidir. */
export function closeWord(a: string, b: string): boolean {
  if (a === b) return true;
  const shortest = Math.min(a.length, b.length);
  if (shortest < 4 || /\d/.test(a + b)) return false;
  return editDistance(a, b) <= (shortest < 8 ? 1 : 2);
}

/** Si todas las palabras de uno están en el otro, aun con errores de tipeo: "Boris" y "Osees y Boris". */
export function overlaps(a: string, b: string): boolean {
  const [x, y] = [tokens(a), tokens(b)];
  const inside = (small: string[], big: string[]) => small.length > 0 && small.every((t) => big.some((other) => closeWord(t, other)));
  return inside(x, y) || inside(y, x);
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
