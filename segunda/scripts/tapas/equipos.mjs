import {
  tintas as T, barra, corrida, curva, elipse, lleno, mover, n, papel, recorte, recta, serie, sombra, trama, trazo, miembro, pieza,
} from './trazos.mjs';

const rad = (g) => (g * Math.PI) / 180;
const polar = (x, y, r, g) => [x + r * Math.cos(rad(g)), y + r * Math.sin(rad(g))];
const linea = (a, b) => `M${a.map(n).join(' ')}L${b.map(n).join(' ')}`;
const arco = (x, y, r, a, b) => `M${polar(x, y, r, a).map(n).join(' ')}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${polar(x, y, r, b).map(n).join(' ')}`;

const sintetizador = () => {
  const perilla = (x, y, r, giro) => serie(11, (i) => trazo(linea(polar(x, y, r + 11, -225 + i * 27), polar(x, y, r + 22, -225 + i * 27)), T.hueso, 5))
    + lleno(elipse(x, y, r), T.hueso) + lleno(elipse(x, y, r * 0.66), T.negro)
    + mover(x, y, giro, lleno(barra(-5.5, -r * 0.62, 11, r * 0.56), T.hueso));
  const blancas = serie(12, (i) => corrida(lleno(barra(214 + i * 98, 500, 90, 270, 7), T.hueso), 4, -3));
  const negras = serie(12, (i) => ([0, 1, 3, 4, 5].includes(i % 7) ? lleno(barra(275 + i * 98, 490, 60, 172, 6), T.negro) : ''));
  const rueda = (x, y) => lleno(barra(x, 540, 46, 190, 12), T.hueso) + serie(5, (i) => trazo(`M${x + 6} ${566 + i * 34}h34`, T.negro, 6)) + lleno(barra(x, y, 46, 22), T.rojo);
  const mueble = lleno(barra(10, 170, 1200, 660, 16), T.negro)
    + corrida(lleno(barra(22, 160, 62, 680, 10), T.rojo), 4, -3) + trazo(barra(22, 160, 62, 680, 10), T.negro, 10)
    + trazo('M96 462H1100', T.hueso, 5)
    + perilla(190, 322, 58, -60) + perilla(385, 322, 58, 40) + perilla(600, 326, 84, -28) + perilla(812, 322, 58, 75)
    + rueda(104, 624) + rueda(158, 584) + blancas + negras;
  return (papel(T.ocre)
    + trama([0, 500, 900, 400], (x, y) => Math.min(0.26, (y - 640 + x * 0.1) / 700), T.negro, 26)
    + `<g transform="rotate(-13 450 480)">${mueble}</g>`);
};

const modular = () => {
  const cables = [
    [[360, 740], [890, 450], -30, 20, 330, T.negro, T.hueso],
    [[165, 350], [585, 370], -12, 14, 420, T.rojo],
    [[262, 455], [20, 540], 14, -22, 300, T.rojo],
    [[490, 470], [1100, 700], -20, 40, 360, T.rojo],
  ];
  const curvaDe = ([a, b, ga, gb, caida]) => [polar(...a, 104, ga + 90), polar(...a, caida, ga + 90), polar(...b, caida, gb + 90), polar(...b, 104, gb + 90)];
  const camino = (cable) => {
    const p = curvaDe(cable);
    const enCurva = Array.from({ length: 61 }, (_, i) => { const t = i / 60, u = 1 - t; return [0, 1].map((e) => u ** 3 * p[0][e] + 3 * u * u * t * p[1][e] + 3 * u * t * t * p[2][e] + t ** 3 * p[3][e]); });
    return [...enCurva, ...[40, 70, 100].flatMap((l) => [polar(...cable[0], l, cable[2] + 90), polar(...cable[1], l, cable[3] + 90)])];
  };
  const tapado = cables.flatMap(camino), puntas = cables.flatMap(([a, b]) => [a, b]);
  // Un jack o una perilla que un cable taparía a medias no se dibuja.
  const libre = (x, y, r) => puntas.some(([a, b]) => a === x && b === y) || tapado.every(([a, b]) => Math.hypot(a - x, b - y) > r + 27);
  const jack = (x, y) => (libre(x, y, 25) ? lleno(elipse(x, y, 25), T.negro) + lleno(elipse(x, y, 16), T.hueso) + lleno(elipse(x, y, 9), T.negro) : '');
  const perilla = (x, y, r, giro) => (libre(x, y, r + 12) ? serie(9, (i) => trazo(linea(polar(x, y, r + 11, -230 + i * 35), polar(x, y, r + 21, -230 + i * 35)), T.negro, 5))
    + lleno(elipse(x, y, r), T.negro) + mover(x, y, giro, lleno(barra(-5, -r + 7, 10, r * 0.62), T.hueso)) : '');
  const modulo = (x, w, dentro) => lleno(barra(x, -80, w - 12, 1100), T.hueso) + dentro;
  const paneles = lleno(barra(-200, -200, 1400, 1400), T.negro)
    + modulo(-170, 270, perilla(20, 150, 40, 30) + perilla(20, 300, 40, -50) + [440, 540, 640, 740].map((y) => jack(20, y)).join(''))
    + modulo(100, 330, perilla(262, 170, 96, 38) + [165, 262, 360].map((x) => jack(x, 350) + jack(x, 455) + jack(x, 740)).join('') + perilla(180, 600, 40, -40) + perilla(345, 600, 40, 70))
    + modulo(430, 210, [132, 197, 262].map((x, i) => lleno(barra(x + 332, 80, 16, 220, 8), T.negro) + lleno(barra(x + 318, 130 + [70, 10, 100][i], 44, 26, 4), T.rojo)).join('') + [490, 585].map((x) => jack(x, 370) + jack(x, 470) + jack(x, 670) + jack(x, 770)).join('') + perilla(537, 570, 38, 20))
    + modulo(640, 420, perilla(740, 170, 58, -30) + perilla(900, 170, 58, 45) + perilla(740, 330, 40, 60) + perilla(880, 330, 40, -20) + [710, 800, 890].map((x) => jack(x, 450) + jack(x, 560) + jack(x, 760)).join(''));
  const ficha = ([x, y], giro, tinta) => mover(x, y, giro, lleno(barra(-12, -8, 24, 40, 8), T.negro) + lleno(barra(-6, -2, 12, 30, 3), T.hueso) + lleno(barra(-25, 24, 50, 88, 10), T.negro) + lleno(barra(-16, 33, 32, 70, 6), tinta) + trazo('M-16 82H16', T.negro, 6));
  const cable = (datos) => {
    const [a, b, ga, gb, , tinta, borde = T.negro] = datos, [p, c1, c2, q] = curvaDe(datos).map((v) => v.map(n).join(' '));
    const d = `M${p}C${c1} ${c2} ${q}`;
    return trazo(d, borde, 42) + trazo(d, tinta, 26) + ficha(a, ga, tinta) + ficha(b, gb, tinta);
  };
  return `<g transform="rotate(11 450 450)">${paneles}${cables.map(cable).join('')}</g>`;
};

const cajaDeRitmos = () => {
  const lado = 142, paso = 162;
  const pad = (c, f) => {
    const x = 96 + c * paso, y = 306 + f * paso, on = [[1, 0], [3, 1], [0, 2], [2, 2]].some(([a, b]) => a === c && b === f);
    return lleno(barra(x, y, lado, lado, 16), T.hueso) + lleno(barra(x + 9, y + 9, lado - 18, lado - 18, 10), on ? T.rojo : T.hueso) + trazo(barra(x + 9, y + 9, lado - 18, lado - 18, 10), T.negro, 6);
  };
  const onda = [16, 30, 54, 84, 60, 92, 70, 40, 58, 34, 22, 44, 28, 14, 10].map((h, i) => trazo(`M${132 + i * 21} ${n(188 - h / 2)}v${h}`, T.negro, 10)).join('');
  const caja = lleno(barra(24, 96, 1100, 1100, 34), T.negro) + corrida(lleno(barra(44, 60, 1100, 1100, 30), T.negro), 0, 0)
    + trazo('M62 1000V90Q62 78 76 78H1100', T.hueso, 5)
    + lleno(barra(96, 116, 364, 144, 8), T.hueso) + onda
    + lleno(elipse(626, 188, 80), T.hueso) + lleno(elipse(626, 188, 66), T.negro) + lleno(elipse(652, 154, 17), T.hueso)
    + serie(4, (f) => serie(4, (c) => pad(c, f)))
    + serie(5, (i) => lleno(barra(766, 306 + i * 108, 120, 72, 10), i === 1 ? T.rojo : T.hueso))
    + [790, 900].map((x) => lleno(elipse(x, 188, 36), T.hueso) + trazo(`M${x} 188l14 -26`, T.negro, 8)).join('');
  return (papel(T.rosa) + `<g transform="rotate(15 450 450)">${caja}</g>`);
};

const vinilo = () => {
  const cx = 345, cy = 455;
  const surcos = [[190, 200, 400], [222, -20, 130], [262, 150, 330], [300, 10, 100], [338, 170, 372], [378, 40, 210], [418, 215, 440]].map(([r, a, b]) => trazo(arco(cx, cy, r, a, b), T.hueso, 4)).join('');
  const disco = lleno(elipse(cx, cy, 465), T.negro) + surcos
    + lleno(elipse(cx, cy, 148), T.hueso) + lleno(elipse(cx, cy, 134), T.rojo) + trazo(arco(cx, cy, 92, 0, 359), T.hueso, 14) + lleno(elipse(cx, cy, 17), T.negro);
  const brazo = trazo('M960 -40L760 150L640 300', T.negro, 46) + trazo('M960 -40L760 150L640 300', T.hueso, 26)
    + mover(622, 322, 38, trazo('M44 12Q86 14 96 -14', T.negro, 24) + trazo('M44 12Q86 14 96 -14', T.hueso, 9) + lleno(barra(-46, -40, 92, 130, 10), T.negro) + lleno(barra(-34, -28, 68, 100, 4), T.hueso) + trazo('M-14 -10V30M14 -10V30', T.negro, 9) + lleno(recta([[-26, 82], [26, 82], [12, 128], [-12, 128]]), T.hueso, `stroke="${T.negro}" stroke-width="8"`));
  const dedo = (x, y, giro, largo, w) => {
    const d = curva([[-w * 0.52, 60, 1], [-w * 0.52, -largo * 0.35], [-w * 0.42, -largo * 0.8], [-w * 0.3, -largo + 6], [0, -largo - 4], [w * 0.3, -largo + 6], [w * 0.42, -largo * 0.8], [w * 0.52, -largo * 0.35], [w * 0.52, 60, 1]]);
    return mover(x, y, giro, trazo(d, T.negro, 20) + lleno(d, T.hueso)
      + lleno(curva([[-w * 0.2, -largo + 36], [-w * 0.2, -largo + 14], [0, -largo + 5], [w * 0.2, -largo + 14], [w * 0.2, -largo + 36], [0, -largo + 42]]), T.rojo)
      + trazo(`M${n(-w * 0.2)} ${n(-largo * 0.5)}Q0 ${n(-largo * 0.5 - 7)} ${n(w * 0.2)} ${n(-largo * 0.5)}`, T.negro, 5));
  };
  const palma = curva([[-104, 20, 1], [-52, -8], [14, -16], [74, 0], [118, 38, 1], [120, 130], [84, 240], [78, 420, 1], [-74, 420, 1], [-76, 260], [-116, 170]]);
  const pulgar = curva([[-60, 250, 1], [-140, 190], [-190, 110], [-226, 40], [-214, 14], [-184, 20], [-140, 76], [-90, 110, 1]]);
  const mano = trazo(palma, T.negro, 20) + trazo(pulgar, T.negro, 20)
    + dedo(92, 50, 15, 158, 54) + dedo(46, 20, 6, 226, 60) + dedo(-16, 10, -3, 250, 62) + dedo(-76, 34, -14, 214, 60)
    + lleno(pulgar, T.hueso) + lleno(palma, T.hueso)
    + trazo('M-92 116Q-74 150 -72 190', T.negro, 8)
    + sombra(palma, [-120, 0, 260, 420], (x, y) => Math.min((x * 1.1 + y * 0.6 - 130) / 170, (y - 50) / 60), T.negro, 17, 20)
    + lleno(curva([[-112, 282, 1], [0, 270], [112, 278, 1], [150, 700, 1], [-140, 700, 1]]), T.negro) + trazo('M-104 312Q0 300 112 308', T.hueso, 8);
  return (papel(T.rojo) + disco + brazo + mover(668, 688, -42, mano, 1.06));
};

const microfonoEnMano = () => {
  const r = 142;
  const bola = lleno(elipse(0, 0, r + 11), T.negro) + corrida(lleno(elipse(0, 0, r), T.hueso), 4, -3)
    + recorte(elipse(0, 0, r), serie(15, (i) => trazo(`M${-r * 2 + i * 38} ${-r}l${2 * r} ${2 * r}M${r * 2 - i * 38} ${-r}l${-2 * r} ${2 * r}`, T.negro, 8)))
    + lleno(barra(-r - 16, 16, 2 * r + 32, 46, 12), T.negro) + trazo(`M${-r + 6} 39H${r - 6}`, T.hueso, 9);
  const cuerpo = recta([[-100, 118], [100, 118], [66, 230], [60, 500], [-60, 500], [-66, 230]]);
  const mic = lleno(cuerpo, T.negro, `stroke="${T.negro}" stroke-width="20"`) + lleno(cuerpo, T.hueso) + trazo('M-84 150H84', T.negro, 9) + bola;
  const dedo = (y, x0, x1, w) => trazo(`M${x0} ${y}H${x1}`, T.negro, w);
  const dorso = curva([[60, 176, 1], [140, 170], [206, 226], [236, 330], [250, 420], [330, 560], [560, 900, 1], [250, 960, 1], [150, 640], [60, 520, 1]]);
  const mano = lleno(dorso, T.negro) + dedo(232, -72, 130, 84) + dedo(322, -84, 150, 86) + dedo(412, -78, 160, 84) + dedo(496, -58, 150, 74)
    + ['M-108 277H118Q150 277 160 262', 'M-114 367H130Q164 367 176 350', 'M-108 455H130Q166 455 184 436'].map((d) => trazo(d, T.cielo, 9)).join('')
    + trazo('M168 232Q104 150 6 176', T.cielo, 84) + trazo('M176 240Q104 150 6 176', T.negro, 66)
    + lleno(elipse(176, 236, 36), T.negro) + lleno(barra(-20, 281, 52, 82, 6), T.ocre);
  return papel(T.cielo) + mover(318, 318, -24, mic + mano, 1.16);
};

const pedalera = () => {
  const pedal = (x, y, tinta, giros, on) => mover(x, y, 0,
    lleno(barra(-118, -8, 260, 420, 22), T.negro) + corrida(lleno(barra(-118, -16, 236, 404, 16), tinta), 4, -3) + trazo(barra(-118, -16, 236, 404, 16), T.negro, 10)
    + giros.map((g, i) => { const px = giros.length === 3 ? -74 + i * 74 : -52 + i * 104; return lleno(elipse(px, 46, giros.length === 3 ? 31 : 40), T.negro) + mover(px, 46, g, trazo(`M0 -8V-22`, T.hueso, 8)); }).join('')
    + lleno(elipse(0, 124, 13), T.negro) + lleno(elipse(0, 124, 7), on ? T.rojo : T.hueso)
    + lleno(elipse(0, 300, 46), T.negro) + lleno(elipse(0, 300, 32), T.hueso) + trazo(elipse(0, 300, 18), T.negro, 6));
  const ficha = (x, y, s) => mover(x, y, 0, lleno(barra(s > 0 ? 0 : -58, -24, 58, 48, 8), T.negro));
  const zapatilla = () => {
    const suela = curva([[-8, -300], [66, -276], [108, -190], [104, -60], [84, 60], [90, 200], [84, 420], [-78, 420], [-86, 200], [-88, 60], [-110, -60], [-108, -190], [-70, -274]]);
    const tela = curva([[84, -165, 1], [82, -60], [62, 60], [68, 200], [62, 420], [-56, 420], [-64, 200], [-66, 60], [-88, -60], [-88, -165, 1]]);
    const puntera = curva([[-6, -276, 0], [52, -256], [86, -184], [84, -150, 1], [0, -182], [-88, -150, 1], [-86, -184], [-58, -254]]);
    return trazo(suela, T.negro, 20) + lleno(suela, T.hueso) + lleno(tela, T.negro) + lleno(puntera, T.hueso) + trazo(puntera, T.negro, 8)
      + trazo('M-46 -120L-34 200M46 -120L34 200', T.hueso, 4)
      + serie(5, (i) => trazo(`M-44 ${-104 + i * 52}L42 ${-80 + i * 52}M44 ${-104 + i * 52}L-42 ${-80 + i * 52}`, T.hueso, 12))
      + lleno(curva([[-126, 190, 1], [0, 160], [124, 190, 1], [150, 700, 1], [-150, 700, 1]]), T.negro) + trazo('M-118 214Q0 184 118 214', T.petroleo, 8);
  };
  return (papel(T.petroleo) + `<g transform="rotate(-9 450 450)">`
    + trazo('M-80 200H1000', T.negro, 24) + trazo('M880 260C1000 330 960 40 1100 60', T.negro, 24)
    + [30, 340, 650].map((x) => ficha(x + 118, 200, 1) + ficha(x - 118, 200, -1)).join('')
    + pedal(30, 112, T.hueso, [30, -40], false) + pedal(340, 112, T.rojo, [-50, 20, 60], true) + pedal(650, 112, T.hueso, [-30, 50], false) + pedal(960, 112, T.rojo, [-50, 20, 60], false)
    + mover(352, 640, 5, zapatilla()) + mover(690, 770, 15, zapatilla()) + '</g>');
};

const teclado = () => {
  const ojo = [-70, 250, -190], mira = [120, 0, 40];
  const resta = (a, b) => a.map((v, i) => v - b[i]), esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const uni = (a) => a.map((v) => v / Math.hypot(...a));
  const z = uni(resta(mira, ojo)), x = uni(vect([0, 1, 0], z)), y = vect(z, x);
  const P = (...p) => { const d = resta(p, ojo), k = 1150 / esc(d, z); return [450 + esc(d, x) * k, 450 - esc(d, y) * k]; };
  const cara = (pts, tinta) => lleno(recta(pts.map((p) => P(...p))), tinta, `stroke="${T.negro}" stroke-width="7" stroke-linejoin="round"`);
  const w = 23.5, marcadas = [3, 5, 7];
  const orden = Array.from({ length: 30 }, (_, i) => 24 - i);
  const teclas = orden.map((i) => {
    const a = i * w + 0.5, b = a + w - 1, baja = marcadas.includes(i) ? -5 : 0;
    return cara([[a, baja, 0], [a, -20, 0], [a, -20, 150], [a, baja, 150]], T.negro) + cara([[a, baja, 0], [b, baja, 0], [b, -20, 0], [a, -20, 0]], T.negro)
      + cara([[a, baja, 0], [b, baja, 0], [b, baja, 150], [a, baja, 150]], marcadas.includes(i) ? T.rosa : T.hueso);
  }).join('');
  const negras = orden.filter((i) => [0, 1, 3, 4, 5].includes(((i % 7) + 7) % 7)).map((i) => {
    const a = (i + 1) * w - 6.5, b = a + 13, f = 54;
    return cara([[a, 0, f], [a, 0, 150], [a + 1, 12, 150], [a + 1, 12, f + 6]], T.negro) + cara([[a, 0, f], [b, 0, f], [b - 1, 12, f + 6], [a + 1, 12, f + 6]], T.negro)
      + cara([[a + 1, 12, f + 6], [b - 1, 12, f + 6], [b - 1, 12, 150], [a + 1, 12, 150]], T.negro)
      + (i < 12 ? trazo(`M${[[b - 3, 12, f + 11], [b - 3, 12, 142]].map((p) => P(...p).map(n).join(' ')).join('L')}`, T.hueso, 3) : '');
  }).join('');
  const plano = (pts) => lleno(recta(pts.map((p) => P(...p))), T.negro, `stroke="${T.negro}" stroke-width="6"`);
  return (papel(T.azul) + plano([[-90, 0, -8], [900, 0, -8], [900, -60, -8], [-90, -60, -8]]) + plano([[-90, 16, 148], [900, 16, 148], [900, -20, 148], [-90, -20, 148]]) + teclas + negras
    + plano([[-90, 16, 150], [900, 16, 150], [900, 16, 260], [-90, 16, 260]]));
};

const bombo = () => {
  const rx = 236, ry = 92, alto = 330, x = (g) => rx * Math.cos(rad(g)), y = (g) => ry * Math.sin(rad(g));
  const cinta = (y0, h, k = 1) => `M${-rx * k} ${y0}A${rx * k} ${ry * k} 0 0 0 ${rx * k} ${y0}V${y0 + h}A${rx * k} ${ry * k} 0 0 1 ${-rx * k} ${y0 + h}z`;
  const madera = (y0) => lleno(cinta(y0, 44, 1.05), T.ocre, `stroke="${T.negro}" stroke-width="16" stroke-linejoin="round"`);
  const pelos = recta([...Array.from({ length: 41 }, (_, i) => { const g = 180 - i * 4.5; return [x(g) * 1.02, y(g) + 40 + (i % 2 ? 34 : 14)]; }), ...Array.from({ length: 41 }, (_, i) => [x(i * 4.5) * 1.02, y(i * 4.5) + 20])]);
  const tientos = Array.from({ length: 17 }, (_, i) => { const g = 176 - i * 10.75; return [x(g) * 1.03, y(g) + (i % 2 ? alto + 8 : 52)]; });
  const zigzag = `M${tientos.map((p) => p.map(n).join(' ')).join('L')}`;
  const manchas = curva([[-250, -40], [-150, -110], [-40, -96], [-60, -40], [-120, -14], [-150, 40], [-230, 40]]) + curva([[70, 30], [130, 0], [240, -10], [250, 60], [150, 110], [90, 80]]);
  const palillo = (px, py, giro, maza) => mover(px, py, giro, trazo('M0 0V-420', T.negro, 34) + trazo('M0 0V-420', T.hueso, 16) + (maza ? pieza(elipse(0, 0, 42, 50), T.rojo, 8) + trazo('M-30 -30Q0 -14 30 -30', T.negro, 7) : ''));
  const dibujo = lleno(cinta(0, alto), T.vino, `stroke="${T.negro}" stroke-width="16"`)
    + sombra(cinta(0, alto), [20, 0, 230, alto + 110], (px) => (px - 60) / 200, T.negro, 19, 30)
    + pieza(pelos, T.hueso, 6) + trazo(zigzag, T.negro, 19) + trazo(zigzag, T.hueso, 9)
    + madera(alto) + madera(0)
    + lleno(elipse(0, 0, rx * 1.05, ry * 1.05), T.negro) + lleno(elipse(0, 0, rx * 0.98, ry * 0.94), T.hueso) + recorte(elipse(0, 0, rx * 0.98, ry * 0.94), lleno(manchas, T.vino));
  return papel(T.azul) + mover(430, 330, 14, dibujo, 1.22) + palillo(440, 300, 38, true) + palillo(300, 262, -28, false);
};

const casete = () => {
  const buje = (x, y, giro) => lleno(elipse(x, y, 8.4), T.hueso) + lleno(elipse(x, y, 7), T.negro) + mover(x, y, giro, lleno(elipse(0, 0, 5.6), T.hueso) + serie(6, (i) => mover(0, 0, i * 60, lleno(barra(-0.9, -5.7, 1.8, 2.8), T.negro))) + lleno(elipse(0, 0, 2.2), T.negro));
  const tornillo = (x, y) => lleno(elipse(x, y, 2), T.hueso) + trazo(`M${x - 0.9} ${y - 0.9}l1.8 1.8`, T.negro, 0.7);
  const cuerpo = barra(-50.2, -32, 100.4, 64, 3);
  const dibujo = lleno(cuerpo, T.negro)
    + corrida(lleno(barra(-44, -27, 88, 43, 2.5), T.hueso), 0.4, -0.3)
    + corrida(lleno(barra(-44.1, -11, 88.2, 20), T.rojo), 0.4, -0.3) + trazo('M-38 -21.5H20M-38 -16H34', T.negro, 0.9)
    + lleno(barra(-33, -8.6, 66, 15.4, 7.6), T.negro)
    + recorte(barra(-11.5, -6, 23, 10.4, 1), lleno(barra(-12, -6, 24, 11), T.hueso) + lleno(elipse(-21.2, -0.9, 25), T.negro) )
    + buje(-21.2, -0.9, 12) + buje(21.2, -0.9, 40)
    + trazo('M-34 32L-31 20.5H31L34 32', T.hueso, 1) + [-22, 22].map((x) => lleno(elipse(x, 27, 2.3), T.ocre)).join('') + [-10, 10].map((x) => lleno(barra(x - 1.6, 25.6, 3.2, 3.2), T.ocre)).join('')
    + [[-46.8, -28.8], [46.8, -28.8], [-46.8, 28.8], [46.8, 28.8], [0, 24]].map(([x, y]) => tornillo(x, y)).join('');
  // Cinta plana que gira sobre sí misma: el ancho se afina en cada vuelta.
  const guia = [[180, 560], [232, 660], [196, 770], [290, 850], [430, 800], [410, 700], [320, 740], [390, 880], [590, 850], [720, 730], [880, 700], [980, 760], [1100, 800]];
  const muestras = guia.slice(1, -2).flatMap((_, i) => Array.from({ length: 16 }, (_, k) => {
    const [a, b, c, d] = guia.slice(i, i + 4), t = k / 16;
    return [0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3));
  }));
  const borde = (s) => muestras.map(([x, y], i) => {
    const [u, v] = muestras[Math.max(0, i - 1)], [p, q] = muestras[Math.min(muestras.length - 1, i + 1)], l = Math.hypot(p - u, q - v), m = s * (3 + 17 * Math.abs(Math.cos(i / 15)));
    return [x - ((q - v) / l) * m, y + ((p - u) / l) * m];
  });
  const cinta = recta([...borde(1), ...borde(-1).reverse()]);
  return (papel(T.ocre) + trazo(cinta, T.ocre, 14) + lleno(cinta, T.negro) + mover(455, 400, -24, dibujo, 9.2));
};

const pandereta = () => {
  const rx = 350, ry = 168, h = 128;
  const anillo = (a, b) => `M${n(rx * Math.cos(rad(a)))} ${n(ry * Math.sin(rad(a)))}A${rx} ${ry} 0 0 1 ${n(rx * Math.cos(rad(b)))} ${n(ry * Math.sin(rad(b)))}`;
  const banda = (a, b) => `${anillo(a, b)}v${h}A${rx} ${ry} 0 0 0 ${n(rx * Math.cos(rad(a)))} ${n(ry * Math.sin(rad(a)) + h)}z`;
  const sonajas = (g) => {
    const x = rx * Math.cos(rad(g)), y = ry * Math.sin(rad(g)) + h / 2, s = Math.max(0.36, Math.abs(Math.sin(rad(g)))), giro = -Math.cos(rad(g)) * 26 * Math.sign(Math.sin(rad(g)));
    const chapa = (dy, g2) => mover(0, dy, g2, lleno(elipse(0, 0, 60 * s, 11), T.ocre, `stroke="${T.negro}" stroke-width="7"`) + lleno(`M${-20 * s} ${-9 * Math.sign(dy) * -1}Q0 ${22 * Math.sign(dy)} ${20 * s} ${9 * Math.sign(dy)}z`, T.ocre, `stroke="${T.negro}" stroke-width="6"`));
    return mover(n(x), n(y), n(giro), lleno(barra(n(-66 * s), -38, n(132 * s), 76, 8), T.negro) + trazo('M0 -36V36', T.hueso, 6) + chapa(-12, -4) + chapa(12, 5));
  };
  const atras = lleno(banda(180, 360), T.hueso, `stroke="${T.negro}" stroke-width="18" stroke-linejoin="round"`) + [210, 250, 290, 330].map(sonajas).join('');
  const frente = lleno(banda(0, 180), T.negro, `stroke="${T.negro}" stroke-width="18" stroke-linejoin="round"`) + corrida(lleno(banda(0, 180), T.hueso), 4, -3) + [150, 112].map(sonajas).join('');
  const pulgar = pieza(miembro([[90, 260, 40], [96, 130, 31], [116, 62, 25]]), T.negro, 6, T.cielo);
  const palma = miembro([[92, 318, 44], [150, 342, 56], [214, 300, 48]]) + miembro([[156, 350, 74], [164, 470, 56], [176, 900, 84]]);
  const dedos = [[232, 300, 238, 176, 238, 132, 24], [190, 306, 194, 168, 190, 106, 27], [142, 312, 142, 172, 136, 114, 28], [94, 312, 90, 190, 84, 142, 27]]
    .map(([a, b, c, d, e, f, r]) => pieza(miembro([[a, b, r + 5], [c, d, r + 1], [e, f, r - 3]]), T.negro, 4, T.hueso)).join('');
  return (papel(T.cielo) + mover(400, 350, -17, atras + pulgar + frente + dedos + lleno(palma, T.negro) + trazo('M112 486Q164 506 218 484', T.ocre, 16), 1.14));
};

export default {
  sintetizador,
  modular,
  cajaderitmos: cajaDeRitmos,
  vinilo,
  microfono: microfonoEnMano,
  pedalera,
  teclado,
  bombo,
  casete,
  pandereta,
};
