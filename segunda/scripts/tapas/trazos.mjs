// Tintas y trazos de las portadas. Cada una es un cuadrado de 900.
// Lo importante va entre x=90 y x=810 (miniatura) y entre y=240 e y=660 (detalle).

export const tintas = {
  negro: '#161815', hueso: '#e4decd', rojo: '#cf4630', azul: '#34509b', ocre: '#d39c33',
  rosa: '#d9a59d', petroleo: '#245653', vino: '#5b1f2a', cielo: '#9ab2bf',
};
const T = tintas;
export const n = (v) => +v.toFixed(1);
export const serie = (cant, fn) => Array.from({ length: cant }, (_, i) => fn(i)).join('');

/** Curva suave que pasa por los puntos. Un tercer valor verdadero marca un vértice. */
export const curva = (puntos, cerrada = true) => {
  const c = puntos.length;
  // Mismo sentido que elipse() y recta(), para poder sumar contornos sin que se calen.
  const area = puntos.reduce((t, [x, y], i) => t + x * puntos[(i + 1) % c][1] - puntos[(i + 1) % c][0] * y, 0);
  const pts = cerrada && area > 0 ? [...puntos].reverse() : puntos;
  const en = (i) => (cerrada ? pts[(i + c) % c] : pts[Math.max(0, Math.min(c - 1, i))]);
  const mano = (a, p, b, largo, signo) => {
    if (p[2]) return [p[0], p[1]];
    const dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy) || 1;
    return [p[0] + (signo * dx * largo) / h / 2.9, p[1] + (signo * dy * largo) / h / 2.9];
  };
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 0; i < (cerrada ? c : c - 1); i++) {
    const p = en(i), q = en(i + 1), largo = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const a = mano(en(i - 1), p, q, largo, 1), b = mano(p, q, en(i + 2), largo, -1);
    d += `C${n(a[0])} ${n(a[1])} ${n(b[0])} ${n(b[1])} ${n(q[0])} ${n(q[1])}`;
  }
  return d + (cerrada ? 'z' : '');
};
export const recta = (pts) => `M${pts.map((p) => p.map(n).join(' ')).join('L')}z`;
export const barra = (x, y, w, h, r = 0) => r
  ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`
  : `M${x} ${y}h${w}v${h}h${-w}z`;
export const elipse = (x, y, rx, ry = rx) => `M${n(x - rx)} ${n(y)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

export const lleno = (d, tinta, extra = '') => `<path d="${d}" fill="${tinta}" ${extra}/>`;
export const trazo = (d, tinta, ancho, extra = '') =>
  `<path d="${d}" fill="none" stroke="${tinta}" stroke-width="${ancho}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
export const mover = (x, y, giro, contenido, escala = 1) => `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${escala})">${contenido}</g>`;
export const papel = (tinta) => lleno(barra(0, 0, 900, 900), tinta);

let prefijo = 'a', ids = 0;
/** Los id de clipPath llevan el de la portada y arrancan de cero en cada una. */
export const empezar = (id) => { prefijo = id; ids = 0; };
export const recorte = (d, contenido) => {
  const id = `${prefijo}-${++ids}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${contenido}</g>`;
};

/** Trama de puntos: tono(x, y) va de 0 (papel) a 1 (tinta plena). */
export const trama = ([x0, y0, w, h], tono, tinta, paso = 21, angulo = 45) => {
  const a = (angulo * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const cx = x0 + w / 2, cy = y0 + h / 2, m = Math.ceil(Math.hypot(w, h) / 2 / paso) + 1;
  let d = '';
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
    const x = cx + (i * cos - j * sin) * paso, y = cy + (i * sin + j * cos) * paso;
    if (x < x0 - paso || x > x0 + w + paso || y < y0 - paso || y > y0 + h + paso) continue;
    const r = n(paso * 0.74 * Math.sqrt(Math.max(0, Math.min(1, tono(x, y)))));
    if (r > paso * 0.13) d += elipse(n(x), n(y), r);
  }
  return lleno(d, tinta);
};
export const sombra = (d, caja, tono, tinta = T.negro, paso, angulo) => recorte(d, trama(caja, tono, tinta, paso, angulo));

/** Tinta de color apenas corrida respecto del negro. */
export const corrida = (contenido, dx = 9, dy = -7) => `<g transform="translate(${dx} ${dy})">${contenido}</g>`;

/** Miembro de ancho variable: une círculos [x, y, radio] con sus tangentes. */
export const miembro = (pts) => pts.map(([x, y, r], i) => {
  const sig = pts[i + 1];
  if (!sig) return elipse(x, y, r);
  const [x2, y2, r2] = sig, h = Math.hypot(x2 - x, y2 - y), base = Math.atan2(y2 - y, x2 - x);
  const a = Math.acos(Math.max(-1, Math.min(1, (r - r2) / h)));
  const p = (cx, cy, radio, ang) => [cx + radio * Math.cos(ang), cy + radio * Math.sin(ang)];
  return elipse(x, y, r) + recta([p(x, y, r, base + a), p(x, y, r, base - a), p(x2, y2, r2, base - a), p(x2, y2, r2, base + a)].reverse());
}).join('');
/** Tinta con filete alrededor. */
export const pieza = (d, tinta, borde = 8, linea = T.negro) => trazo(d, linea, borde * 2) + lleno(d, tinta);
