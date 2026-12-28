import {
  tintas as T, barra, corrida, curva, elipse, lleno, mover, n, papel, recorte, recta, serie, sombra, trama, trazo, miembro, pieza,
} from './trazos.mjs';


/** Mástil en milímetros, con el puente en x=0. */
const mastil = ({ escala, trastes, junta, w0, w1, cuerdas, sep0, sep1, desde, tinta = T.negro, linea = T.hueso, filo = T.hueso, marca = T.rojo, grosor = 2.7, r = 7.5 }) => {
  const x = (i) => escala * 2 ** (-i / 12), w = (px) => w1 + ((w0 - w1) * (escala - px)) / (escala - junta);
  const lado = (extra) => recta([[junta, -w0 - extra], [escala, -w1 - extra], [escala, w1 + extra], [junta, w0 + extra]]);
  return lleno(lado(11), T.negro) + lleno(lado(5), filo) + lleno(lado(0), tinta)
    + serie(trastes, (i) => { const px = x(i + 1); return trazo(`M${n(px)} ${n(-w(px) + 1)}V${n(w(px) - 1)}`, linea, 2.6); })
    + [3, 5, 7, 9, 15, 17, 19].map((i) => lleno(elipse((x(i) + x(i - 1)) / 2, 0, r), marca)).join('')
    + [-0.5, 0.5].map((k) => lleno(elipse((x(12) + x(11)) / 2, k * w0, r * 0.9), marca)).join('')
    + serie(cuerdas, (i) => { const k = i - (cuerdas - 1) / 2; return trazo(`M${desde} ${n(k * sep0)}L${escala} ${n(k * sep1)}`, linea, n(grosor * (1 - i * 0.09))); });
};

const guitarraElectrica = () => {
  const cuerpo = curva([[-142, 20], [-118, -95], [-45, -158], [45, -140], [112, -120], [185, -134], [250, -142], [298, -118], [290, -84], [252, -62], [236, -30, 1], [236, 30, 1], [222, 62], [262, 92], [272, 122], [232, 146], [160, 138], [70, 118], [-10, 150], [-85, 160], [-132, 105]]);
  const golpeador = curva([[238, -27, 1], [232, -62], [200, -100], [120, -84], [60, -74], [22, -52], [14, 0], [16, 55], [-14, 84], [-26, 108], [-4, 122], [70, 98], [150, 112], [215, 120], [236, 100], [205, 62], [238, 27, 1]]);
  const pastilla = (x) => lleno(barra(x - 20, -45, 40, 90, 9), T.rojo) + serie(6, (i) => lleno(elipse(x, -26 + i * 10.4, 4), T.hueso));
  const perilla = (x, y) => lleno(elipse(x, y, 16), T.hueso) + lleno(elipse(x, y, 9.5), T.negro) + trazo(`M${x} ${y}l7 -9`, T.hueso, 3.4);
  const dibujo = corrida(lleno(cuerpo, T.hueso), 3, -1) + trazo(cuerpo, T.negro, 8)
    + sombra(cuerpo, [-150, -170, 480, 340], (x, y) => Math.min(0.5, (y - 0.5 * x - 62) / 170), T.negro, 13, 20)
    + recorte(cuerpo, trazo(cuerpo, T.hueso, 24) + trazo(cuerpo, T.negro, 8))
    + lleno(golpeador, T.negro)
    + lleno(barra(-104, -30, 66, 60, 10), T.negro) + lleno(barra(-97, -23, 52, 46, 5), T.rojo) + serie(6, (i) => lleno(elipse(-62, -21 + i * 8.4, 3.4), T.negro))
    + mastil({ escala: 648, trastes: 21, junta: 186, w0: 28, w1: 21, cuerdas: 6, sep0: 10.4, sep1: 6.8, desde: 0 })
    + pastilla(150) + pastilla(62)
    + lleno(barra(-18, -40, 34, 80, 4), T.negro) + lleno(barra(-13, -35, 24, 70, 2), T.hueso)
    + serie(6, (i) => lleno(barra(-9, -30.4 + i * 10.4, 16, 8.4, 1), T.negro))
    + serie(6, (i) => { const k = i - 2.5; return trazo(`M-62 ${n(k * 8.4)}L0 ${n(k * 10.4)}L186 ${n(k * 9.4)}`, T.hueso, 2.7 - i * 0.24); })
    + serie(6, (i) => trazo(`M-60 ${n((i - 2.5) * 8.4)}L-20 ${n((i - 2.5) * 9.7)}`, T.negro, 2.7 - i * 0.2))
    + perilla(58, 80) + perilla(12, 102)
    + mover(196, 88, -12, lleno(barra(-22, -12, 44, 24, 5), T.hueso) + lleno(barra(-13, -4, 26, 8, 3), T.negro) + lleno(barra(1, -7, 9, 14, 2), T.rojo))
    + trazo('M-78 14C-60 62 0 66 96 60', T.negro, 14) + trazo('M-78 14C-60 62 0 66 96 60', T.hueso, 6.5) + lleno(elipse(-78, 14, 8), T.hueso) + lleno(elipse(98, 60, 8), T.rojo);
  return papel(T.rojo)
    + trama([0, 0, 900, 900], (x, y) => Math.min(0.36, (x * 0.9 + y - 1130) / 900), T.negro, 26)
    + mover(345, 530, -38, dibujo, 1.75);
};

const guitarraOffset = () => {
  const cuerpo = curva([[-150, 40], [-138, -70], [-70, -146], [20, -140], [95, -112], [180, -128], [262, -158], [322, -146], [326, -112], [278, -78], [244, -30, 1], [244, 30, 1], [240, 66], [282, 104], [284, 140], [226, 156], [140, 124], [60, 122], [-20, 166], [-105, 158], [-146, 106]]);
  const golpeador = curva([[246, -27, 1], [252, -70], [270, -112], [230, -118], [150, -92], [60, -88], [22, -60], [16, 0], [20, 52], [78, 76], [140, 92], [206, 126], [246, 122], [216, 74], [246, 27, 1]]);
  const pastilla = (x) => lleno(barra(x - 25, -46, 50, 92, 7), T.negro) + lleno(barra(x - 13, -39, 26, 78, 12), T.hueso) + serie(6, (i) => lleno(elipse(x, -26 + i * 10.4, 4.6), T.negro));
  const dibujo = corrida(lleno(cuerpo, T.azul), 3, 1) + trazo(cuerpo, T.negro, 8)
    + sombra(cuerpo, [-160, -170, 500, 350], (x, y) => Math.min(0.75, (y * 0.9 - x - 20) / 190), T.negro, 13, 20)
    + lleno(golpeador, T.negro) + recorte(golpeador, lleno(golpeador, T.hueso) + trazo(golpeador, T.negro, 11))
    + mastil({ escala: 648, trastes: 21, junta: 190, w0: 28, w1: 21, cuerdas: 6, sep0: 10.4, sep1: 6.8, desde: 0, marca: T.hueso })
    + pastilla(160) + pastilla(56)
    + lleno(barra(-22, -42, 38, 84, 5), T.negro) + lleno(barra(-15, -36, 24, 72, 2), T.hueso) + serie(6, (i) => lleno(barra(-11, -30.4 + i * 10.4, 16, 8.4, 1), T.negro))
    + serie(6, (i) => { const k = (i - 2.5) * 10.4; return trazo(`M-4 ${n(k)}H190`, T.negro, 3.4 - i * 0.2); })
    + mover(112, 104, 22, lleno(barra(-34, -13, 68, 26, 13), T.negro) + lleno(elipse(-16, 0, 8), T.hueso) + lleno(elipse(16, 0, 8), T.hueso));
  return papel(T.rosa) + mover(545, 690, -118, dibujo, 1.9);
};

const voz = () => {
  const cara = curva([[250, 40], [312, 96], [328, 140], [329, 172], [315, 197], [334, 236], [364, 272], [358, 290], [329, 299, 1], [333, 314], [344, 325], [330, 338], [250, 340, 1], [262, 402], [306, 412], [314, 426], [297, 441], [303, 468], [282, 500], [238, 502], [168, 456], [122, 372, 1], [100, 330], [40, 250], [120, 80]]);
  const cuello = curva([[-6, 280, 1], [110, 300, 1], [170, 400, 1], [236, 490, 1], [196, 550], [200, 720, 1], [-90, 720, 1], [-30, 460]]);
  const pelo = curva([[322, 118, 1], [312, 60], [250, -4], [150, -24], [48, 14], [-16, 100], [-28, 210], [0, 310], [44, 384, 1], [96, 356], [118, 318, 1], [104, 268], [120, 236], [152, 230], [176, 258, 1], [186, 188], [180, 150, 1], [250, 140]]);
  const rodete = curva([[10, 92], [6, 20], [-46, -24], [-116, -4], [-140, 66], [-108, 130], [-40, 142]]);
  const oreja = curva([[116, 262], [130, 240], [156, 248], [160, 280], [142, 322], [126, 328], [114, 300]]);
  const cabeza = pieza(rodete, T.negro, 5, T.azul) + pieza(pelo, T.negro, 5, T.azul)
    + lleno(cuello, T.negro) + lleno(cara, T.hueso)
    + lleno(curva([[336, 338, 1], [300, 332], [246, 338, 1], [240, 372], [256, 404], [310, 413, 1], [292, 376]]), T.negro)
    + trazo(curva([[240, 214], [270, 226], [304, 210]], false), T.negro, 12)
    + trazo(curva([[238, 172], [270, 156], [312, 166]], false), T.negro, 14)
    + lleno(pelo, T.negro)
    + trazo(oreja, T.negro, 10) + lleno(oreja, T.hueso) + trazo('M146 264C132 266 130 286 138 302', T.negro, 6) + lleno(elipse(134, 348, 11), T.rojo);
  const mic = lleno(recta([[50, -46], [74, -42], [400, -28], [400, 28], [74, 42], [50, 46]]), T.negro)
    + lleno(elipse(0, 0, 70), T.negro) + lleno(elipse(0, 0, 59), T.hueso)
    + recorte(elipse(0, 0, 59), serie(7, (i) => trazo(`M${-57 + i * 19} -60V60M-60 ${-57 + i * 19}H60`, T.negro, 6)))
    + lleno(barra(36, -62, 26, 124, 5), T.negro) + trazo('M49 -46V46', T.rojo, 9);
  const antebrazo = miembro([[214, 34, 52], [300, 150, 48], [560, 480, 92]]);
  const manga = miembro([[322, 178, 74], [700, 660, 130]]);
  const mano = pieza(antebrazo, T.hueso) + lleno(manga, T.negro)
    + pieza(miembro([[150, -20, 30], [150, 30, 34], [240, 30, 40], [250, -20, 30]]), T.hueso)
    + [262, 224, 186, 148].map((x, i) => pieza(miembro([[x, -48 + [6, 0, 0, 5][i], 19], [x - 2, 30 - [12, 0, 2, 8][i], 21]]), T.hueso, 6)).join('')
    + pieza(miembro([[176, 72, 22], [118, 56, 20], [98, 40, 17]]), T.hueso, 7);
  return papel(T.azul)
    + mover(128, 150, -15, cabeza, 1.06)
    + lleno(curva([[-80, 770], [40, 700], [200, 650], [470, 670, 1], [560, 770], [610, 960], [-80, 960]]), T.negro)
    + mover(640, 496, 40, mic + mano, 0.95);
};


const bateria = () => {
  const tambor = (x, y, rx, ry, alto, giro, lados = 5, conTrama = true) => {
    const casco = `M${-rx} 0A${rx} ${ry} 0 0 0 ${rx} 0V${alto}A${rx} ${ry} 0 0 1 ${-rx} ${alto}z`;
    const torre = (i) => {
      const a = Math.PI * ((i + 0.5) / lados), px = -Math.cos(a) * rx * 0.97, py = Math.sin(a) * ry;
      return trazo(`M${n(px)} ${n(py + 8)}V${n(py + alto - 4)}`, T.negro, 7) + lleno(barra(n(px - 13), n(py + alto * 0.28), 26, n(alto * 0.44), 7), T.negro) + lleno(barra(n(px - 7), n(py + alto * 0.28 + 6), 14, n(alto * 0.44 - 12), 4), T.hueso);
    };
    return mover(x, y, giro, trazo(casco, T.negro, 12) + lleno(casco, T.rojo)
      + (conTrama ? sombra(casco, [-rx, -ry, 2 * rx, alto + 2 * ry], (px) => (px - rx * 0.1) / (rx * 0.9), T.negro, 20) : '')
      + serie(lados, torre) + trazo(`M${-rx} ${alto}A${rx} ${ry} 0 0 0 ${rx} ${alto}`, T.negro, 24)
      + lleno(elipse(0, 0, rx + 9, ry + 9), T.negro) + lleno(elipse(0, 0, rx - 5, ry - 5), T.hueso) + trazo(`M${-rx} 3A${rx} ${ry} 0 0 0 ${rx} 3`, T.negro, 10));
  };
  const plato = (x, y, rx, ry, giro) => mover(x, y, giro, lleno(elipse(0, 8, rx + 4, ry + 5), T.negro) + lleno(elipse(0, 0, rx, ry), T.ocre)
    + trazo(elipse(0, 0, rx * 0.68, ry * 0.64), T.negro, 4)
    + lleno(`M${-rx * 0.2} 0C${-rx * 0.13} ${-ry * 0.95} ${rx * 0.13} ${-ry * 0.95} ${rx * 0.2} 0Q0 ${ry * 0.36} ${-rx * 0.2} 0z`, T.negro) + trazo(`M0 ${-ry * 0.5}V${-ry - 22}`, T.negro, 13));
  const cx = 560, cy = 760, r = 250;
  const musico = lleno(miembro([[470, 60, 62], [462, 104, 50]]), T.negro)
    + lleno(curva([[404, 60], [396, 4], [440, -40], [506, -34], [538, 14], [534, 84], [546, 172, 1], [506, 150], [490, 90]]), T.negro)
    + lleno(miembro([[466, 130, 34], [470, 210, 50]]), T.negro) + lleno(curva([[360, 216], [470, 168], [580, 214], [606, 300], [590, 560], [370, 560], [340, 300]]), T.negro)
    + lleno(miembro([[372, 246, 46], [254, 330, 36], [176, 232, 25], [164, 210, 31]]), T.negro)
    + trazo('M104 258L318 82', T.negro, 15);
  const brazo = lleno(miembro([[566, 246, 46], [654, 336, 34], [648, 216, 24], [646, 196, 29]]), T.negro);
  return papel(T.cielo) + mover(0, 58, 0, musico)
    + trazo('M806 236L770 900', T.negro, 15) + trazo('M96 400V900', T.negro, 13)
    + trazo('M470 470V560', T.negro, 34)
    + mover(96, 478, 0, lleno(elipse(0, 26, 160, 24), T.negro) + lleno(elipse(0, 19, 155, 19), T.ocre)) + plato(96, 458, 158, 25, 0)
    + tambor(222, 584, 158, 44, 108, -3) + trazo('M222 730V900M222 780L150 900M222 780L294 900', T.negro, 13)
    + tambor(846, 640, 150, 42, 330, 0, 5, false)
    + lleno(elipse(cx, cy, r + 10), T.negro) + lleno(elipse(cx, cy, r - 6), T.rojo)
    + lleno(elipse(cx, cy, r - 32), T.negro) + lleno(elipse(cx, cy, r - 42), T.hueso) + lleno(elipse(cx + 92, cy + 60, 46), T.negro)
    + serie(8, (i) => mover(cx, cy, 22.5 + i * 45, lleno(barra(-17, -r - 16, 34, 74, 7), T.negro) + lleno(barra(-8, -r - 7, 16, 54, 4), T.hueso)))
    + trazo('M560 440V560', T.negro, 30)
    + mover(0, 58, 0, brazo)
    + tambor(430, 440, 118, 36, 122, -7) + tambor(686, 440, 118, 36, 122, 7)
    + plato(842, 214, 190, 44, 12) + trazo('M620 296L784 190', T.negro, 15);
};

const grito = () => {
  const cara = curva([[230, 40], [306, 84], [326, 134], [329, 164], [313, 190], [334, 228], [366, 266], [360, 286], [331, 295, 1], [336, 308], [348, 320], [336, 334, 1], [270, 338], [228, 354, 1], [222, 392], [244, 430], [304, 452, 1], [320, 464], [311, 482], [304, 498], [312, 524], [296, 556], [250, 564], [196, 532], [146, 470], [116, 380], [60, 330], [60, 180], [120, 70]]);
  const cuello = curva([[30, 300, 1], [140, 380, 1], [190, 470], [250, 540, 1], [240, 566, 1], [216, 620], [222, 760, 1], [-90, 760, 1], [0, 520]]);
  const pelo = curva([[326, 116, 1], [280, 122], [226, 112, 1], [206, 160], [196, 220], [182, 306, 1], [154, 268], [128, 232], [98, 250], [88, 316], [70, 420, 1], [30, 440], [-46, 444, 1], [-10, 400], [4, 344, 1], [-50, 352], [-130, 332, 1], [-70, 300], [-36, 248, 1], [-90, 238], [-164, 196, 1], [-90, 182], [-28, 140, 1], [-70, 116], [-122, 56, 1], [-50, 62], [24, 40, 1], [6, 16], [-12, -28, 1], [70, -10], [190, -22], [290, 24], [334, 78]]);
  const boca = curva([[336, 334, 1], [270, 338], [228, 354, 1], [222, 392], [244, 430], [304, 452, 1], [286, 414], [294, 366]]);
  const oreja = curva([[96, 262], [108, 236], [136, 240], [146, 270], [132, 312], [114, 324], [98, 298]]);
  const mic = lleno(elipse(0, 0, 80), T.negro) + lleno(elipse(0, 0, 67), T.rojo)
    + recorte(elipse(0, 0, 67), serie(7, (i) => trazo(`M${-66 + i * 22} -72V72M-72 ${-66 + i * 22}H72`, T.negro, 7)))
    + lleno(recta([[52, -56], [76, -50], [470, -32], [470, 32], [76, 50], [52, 56]]), T.negro) + trazo('M64 -48V48', T.hueso, 10);
  const mano = pieza(miembro([[250, 30, 50], [320, 200, 46], [400, 620, 90]]), T.hueso, 7)
    + [292, 250, 208, 166].map((x, i) => pieza(miembro([[x, -50 + [6, 0, 0, 5][i], 21], [x - 2, 40 - [12, 0, 2, 8][i], 24]]), T.hueso, 7)).join('')
    + pieza(miembro([[202, 84, 24], [138, 66, 21], [114, 46, 17]]), T.hueso, 7);
  const cabeza = lleno(cuello, T.negro) + lleno(cara, T.hueso)
    + lleno(boca, T.negro) + recorte(boca, lleno(curva([[250, 470], [232, 424], [264, 404], [298, 420], [330, 480]]), T.rojo))
    + lleno(curva([[322, 338, 1], [280, 341], [248, 352, 1], [254, 367, 1], [286, 361], [308, 360, 1]]), T.hueso)
    + trazo(curva([[252, 300], [212, 330], [194, 372]], false), T.negro, 8)
    + trazo(curva([[304, 212], [272, 216], [238, 204]], false), T.negro, 13) + trazo('M240 205L222 190', T.negro, 8)
    + trazo(curva([[316, 186], [288, 168], [240, 164]], false), T.negro, 17)
    + lleno(pelo, T.negro) + trazo(oreja, T.negro, 10) + lleno(oreja, T.hueso) + trazo('M126 258C112 260 110 278 118 294', T.negro, 6);
  const escena = mover(196, 180, -10, cabeza, 1.14)
    + lleno(curva([[-120, 860], [30, 770], [110, 690, 1], [300, 740], [440, 716, 1], [520, 800], [570, 960], [-120, 960]]), T.negro)
    + mover(704, 558, 46, mic + mano, 0.88);
  return papel(T.ocre) + `<g transform="translate(900 0) scale(-1 1)">${escena}</g>`;
};

const bajo = () => {
  const traste = (i) => -1500 * (1 - 2 ** (-i / 12));
  const ancho = (x) => 52 - x * 0.012;
  const pala = curva([[-6, -52, 1], [34, -64], [66, -100], [108, -108], [390, -46], [446, -18], [460, 28], [436, 72], [384, 86], [330, 80], [220, 76], [90, 68], [-6, 52, 1]]);
  const poste = (i) => [102 + i * 90, -32 + i * 20];
  const oreja = curva([[-15, 4, 1], [-34, -22], [-42, -66], [-30, -84], [0, -88], [30, -84], [42, -66], [34, -22], [15, 4, 1]]);
  const clavijas = serie(4, (i) => mover(...poste(i), 12.5, lleno(barra(-12, -120, 24, 80), T.negro) + trazo('M0 -100V-60', T.hueso, 7) + mover(0, -112, 0, pieza(oreja, T.hueso, 7))));
  const cuerdas = serie(4, (i) => {
    const [x, y] = poste(i), k = (i - 1.5) * 26;
    return trazo(`M0 ${k}L${x} ${y + 12}`, T.negro, 10 - i) + trazo(`M-900 ${n(k * 1.2)}L0 ${k}`, T.hueso, 11 - i * 1.5);
  });
  const postes = serie(4, (i) => { const [x, y] = poste(i); return lleno(elipse(x, y, 26), T.negro) + lleno(elipse(x, y, 17), T.hueso) + trazo(`M${x - 9} ${y + 4}L${x + 9} ${y - 4}`, T.negro, 6); });
  const lado = (extra) => recta([[-900, -ancho(-900) - extra], [0, -ancho(0) - extra / 2], [0, ancho(0) + extra / 2], [-900, ancho(-900) + extra]]);
  const mango = pieza(lado(12), T.ocre, 8) + lleno(lado(0), T.negro)
    + serie(9, (i) => { const x = n(traste(i + 1)); return trazo(`M${x} ${n(-ancho(x) + 4)}V${n(ancho(x) - 4)}`, T.ocre, 6); })
    + [3, 5, 7].map((i) => lleno(elipse((traste(i) + traste(i - 1)) / 2, 0, 11), T.ocre)).join('');
  const dedos = [[-66, -48, -52, 14], [-134, -118, -122, -12], [-202, -192, -190, 12], [-262, -262, -252, 38]]
    .map(([a, b, c, y], i) => pieza(miembro([[a, 146, 32 - i * 2], [b, 84 + i * 4, 28 - i * 2], [c, y, 21 - i]]), T.hueso, 6)).reverse().join('');
  const palmaAtras = pieza(miembro([[-262, 140, 28], [-150, 270, 70], [10, 440, 60], [300, 840, 90]]) + miembro([[-66, 140, 32], [-86, 250, 74], [10, 440, 60]]) + recta([[-262, 140], [-150, 270], [-86, 250], [-66, 140]]), T.hueso, 7)
    + lleno(miembro([[90, 540, 84], [400, 940, 130]]), T.negro);
  const pulgar = pieza(miembro([[-150, 30, 34], [-150, -70, 27], [-146, -90, 23]]), T.hueso, 6);
  return papel(T.vino) + mover(356, 604, -34, palmaAtras + pulgar + clavijas + pieza(pala, T.ocre, 9) + mango
    + lleno(barra(-9, -57, 18, 114, 3), T.negro) + lleno(barra(-4, -53, 9, 106, 2), T.hueso)
    + cuerdas + postes + dedos, 1.12);
};

const amplificador = () => {
  const perilla = (x, i) => lleno(elipse(x, 172, 23), T.hueso) + lleno(elipse(x, 172, 13), T.negro) + mover(x, 172, [-60, 20, 75, -20, 45, 110][i], lleno(barra(-3.5, -22, 7, 20), T.negro));
  const tela = barra(118, 262, 760, 640, 12);
  const frente = lleno(barra(40, 74, 916, 960, 26), T.negro)
    + lleno(barra(78, 112, 840, 116, 8), T.hueso) + lleno(barra(88, 122, 820, 96, 5), T.negro)
    + [262, 340, 418, 496, 574, 652].map(perilla).join('')
    + lleno(elipse(134, 172, 25), T.hueso) + lleno(elipse(134, 172, 13), T.negro)
    + lleno(barra(742, 144, 36, 56, 5), T.hueso) + lleno(barra(749, 151, 22, 22, 2), T.negro) + lleno(elipse(842, 172, 22), T.hueso) + lleno(elipse(842, 172, 15), T.ocre)
    + lleno(barra(100, 244, 796, 700, 18), T.hueso) + lleno(tela, T.negro) + recorte(tela, lleno(tela, T.ocre)
      + lleno(elipse(570, 640, 306), T.negro) + lleno(elipse(570, 640, 280), T.ocre) + lleno(elipse(570, 640, 250), T.negro)
      + trazo(elipse(570, 640, 205), T.ocre, 7) + trazo(elipse(570, 640, 160), T.ocre, 7) + lleno(elipse(570, 640, 104), T.ocre) + trazo(elipse(570, 640, 78), T.negro, 6)
      + serie(46, (i) => trazo(`M118 ${262 + i * 20}H880`, T.negro, 4)));
  const manija = trazo('M340 72C350 14 650 14 660 72', T.negro, 34) + trazo('M362 58C390 28 610 28 638 58', T.hueso, 6);
  const mic = trazo('M-250 0C-330 10 -350 60 -420 60', T.negro, 22) + trazo('M-190 520L-60 250L20 44', T.negro, 40) + trazo('M-190 520L-60 250L20 44', T.hueso, 18)
    + lleno(recta([[-250, -26], [62, -44], [62, 44], [-250, 26]]), T.negro) + lleno(recta([[-238, -12], [56, -30], [56, 30], [-238, 12]]), T.hueso)
    + lleno(barra(56, -56, 26, 112, 6), T.negro) + lleno(barra(78, -58, 92, 116, 34), T.negro) + lleno(barra(88, -46, 70, 92, 26), T.hueso)
    + recorte(barra(88, -46, 70, 92, 26), serie(5, (i) => trazo(`M${94 + i * 15} -50V50M80 ${-34 + i * 17}H170`, T.negro, 5.5))) + lleno(barra(-6, -34, 26, 68, 3), T.negro);
  const cable = 'M134 172C110 330 -40 260 -120 420';
  return papel(T.petroleo) + mover(24, 118, -9, manija + frente + trazo(cable, T.negro, 32) + trazo(cable, T.hueso, 15) + lleno(barra(116, 160, 36, 66, 7), T.negro) + lleno(barra(123, 168, 22, 48, 4), T.hueso))
    + mover(330, 640, -20, mic, 1.15);
};

const puno = (x, y, giro, tinta, borde, escala = 1) => mover(x, y, giro, pieza(miembro([[0, 760, 74], [0, 90, 38], [0, 60, 40]]), tinta, 6, borde)
  + pieza(miembro([[-22, 30, 34], [22, 30, 34], [20, 0, 32], [-22, 0, 32]]), tinta, 6, borde)
  + [-42, -15, 12, 38].map((k, i) => pieza(miembro([[k, -34 + [4, 0, 1, 7][i], 15], [k, 4, 15]]), tinta, 4, borde)).join('')
  + pieza(miembro([[-46, 38, 16], [-6, 24, 15], [14, 22, 13]]), tinta, 4, borde), escala);
const palma = (x, y, giro, tinta, borde, escala = 1) => mover(x, y, giro, pieza(miembro([[0, 760, 74], [0, 100, 36], [0, 70, 38]])
  + miembro([[-24, 40, 30], [24, 40, 30], [28, 0, 26], [-26, 0, 26], [-24, 40, 30]])
  + miembro([[-38, 0, 14], [-62, -72, 11]]) + miembro([[-14, -10, 15], [-22, -102, 11]]) + miembro([[12, -10, 15], [18, -100, 11]]) + miembro([[36, 2, 14], [54, -70, 10]]) + miembro([[34, 54, 18], [72, 14, 14], [90, -14, 11]]), tinta, 5, borde), escala);

const publico = () => {
  const cabeza = (x, y, k, forma) => mover(x, y, 0, pieza(miembro([[0, 0, 74], [0, 40, 60]]) + miembro([[0, 80, 40], [0, 160, 48]]) + curva([[-210, 400], [-190, 210], [-60, 150], [60, 150], [190, 210], [210, 400]]) + forma, T.negro, 5, T.ocre), k);
  const rulos = serie(11, (i) => elipse(Math.cos(i * 0.571) * 74, -14 + Math.sin(i * 0.571) * 66, 32));
  const largo = curva([[-80, -10], [-60, -78], [0, -96], [62, -78], [82, 0], [104, 96], [74, 124], [-74, 124], [-104, 96]]);
  const cuernos = (x, y, giro, escala) => mover(x, y, giro, pieza(miembro([[0, 760, 74], [0, 100, 37], [0, 60, 40]]) + miembro([[-24, 30, 30], [24, 30, 30], [26, 2, 28], [-26, 2, 28], [-24, 30, 30]])
    + miembro([[-38, 4, 15], [-50, -108, 12]]) + miembro([[38, 4, 14], [54, -84, 11]]), T.negro, 6, T.ocre)
    + [-13, 13].map((k) => pieza(miembro([[k, -20, 14], [k, 14, 14]]), T.negro, 4, T.ocre)).join('') + pieza(miembro([[-44, 44, 16], [-10, 26, 14], [16, 22, 13]]), T.negro, 4, T.ocre), escala);
  const tacho = (x, giro) => trazo(`M${x} 60V108`, T.rojo, 12) + mover(x, 128, giro, lleno(recta([[-34, -34], [34, -34], [46, 62], [-46, 62]]), T.rojo) + lleno(barra(-52, 70, 104, 14), T.rojo));
  const parlante = (y) => lleno(barra(646, y, 176, 176, 6), T.rojo) + lleno(elipse(734, y + 92, 66), T.ocre) + lleno(elipse(734, y + 92, 54), T.rojo) + lleno(elipse(734, y + 92, 20), T.ocre);
  const arriba = miembro([[430, 300, 50], [430, 324, 40]]) + curva([[378, 306], [374, 262], [424, 238], [478, 256], [486, 316], [500, 390, 1], [462, 372]]) + miembro([[430, 356, 26], [430, 400, 36]])
    + curva([[344, 430], [430, 386], [516, 430], [506, 560], [530, 680], [330, 680], [354, 560]])
    + miembro([[362, 430, 32], [280, 356, 23], [262, 246, 17]]) + miembro([[498, 430, 32], [580, 352, 23], [574, 236, 17]])
    + miembro([[364, 650, 48], [330, 760, 42]]) + miembro([[496, 650, 48], [530, 760, 42]]);
  const dedos = (x, y, s) => [-15, -5, 6, 16].map((k, i) => miembro([[x + k, y + 10, 8], [x + k * 1.8, y - 32 + Math.abs(i - 1.4) * 7, 6]])).join('') + miembro([[x + s * 12, y + 24, 9], [x + s * 36, y + 4, 6]]);
  return papel(T.ocre)
    + lleno(barra(-10, 36, 920, 24), T.rojo) + tacho(150, 16) + tacho(420, 0) + tacho(690, -14)
    + parlante(214) + parlante(400) + parlante(586)
    + palma(34, 340, -12, T.rojo, T.ocre, 0.85)
    + pieza(arriba + dedos(261, 230, 1) + dedos(575, 220, -1), T.negro, 6, T.ocre)
    + cuernos(196, 480, -10, 1.3) + palma(664, 470, 8, T.negro, T.ocre, 1.2) + puno(842, 560, 14, T.negro, T.ocre, 0.95)
    + cabeza(430, 770, 1.05, rulos) + cabeza(80, 810, 1, largo) + cabeza(756, 810, 1.05, elipse(6, -98, 36));
};

/** Guitarra chica para figuras enteras, en milímetros y con el puente en x=0. */
const guitarraChica = (tinta, { linea = T.negro, golpeador = true } = {}) => {
  const cuerpo = curva([[-142, 20], [-118, -95], [-45, -150], [45, -132], [112, -112], [185, -126], [250, -140], [298, -118], [286, -80], [236, -30, 1], [236, 30, 1], [262, 92], [272, 122], [232, 146], [160, 130], [70, 112], [-10, 150], [-85, 156], [-132, 105]]);
  const negra = golpeador ? tinta : linea;
  return pieza(barra(200, -20, 460, 40), linea, 4, linea) + pieza(recta([[648, -22], [690, -40], [820, -46], [836, -20], [800, 16], [700, 24], [648, 22]]), tinta, 7, linea)
    + serie(6, (i) => trazo(`M${702 + i * 21} -40V-62`, linea, 11))
    + pieza(cuerpo, tinta, 7, linea) + (golpeador ? lleno(curva([[240, -22, 1], [200, -96], [100, -76], [10, -40], [0, 50], [60, 82], [200, 104], [226, 70], [240, 22, 1]]), linea) : '')
    + lleno(barra(40, -42, 34, 84, 5), negra) + lleno(barra(130, -42, 34, 84, 5), negra) + lleno(barra(-30, -38, 22, 76, 3), linea)
    + (golpeador ? trazo('M-20 -10H640M-20 10H640', tinta, 5) : trazo('M-20 -10H236M-20 10H236', linea, 4) + trazo('M240 -10H640M240 10H640', tinta, 5));
};

const banda = () => {
  const guitarrista = miembro([[196, 268, 50], [198, 300, 38]]) + serie(9, (i) => elipse(192 + Math.cos(2.7 + i * 0.5) * 48, 256 + Math.sin(2.7 + i * 0.5) * 42, 24)) + miembro([[196, 330, 26], [192, 372, 34]])
    + curva([[110, 404], [190, 356], [276, 396], [292, 480], [268, 640], [282, 960, 1], [96, 960, 1], [120, 640], [96, 480]]);
  const baterista = miembro([[706, 262, 46], [702, 294, 36]]) + curva([[660, 262], [664, 214], [712, 200], [756, 226], [764, 300], [782, 356, 1], [730, 340]]) + miembro([[706, 320, 24], [706, 360, 32]])
    + curva([[622, 396], [706, 350], [792, 394], [800, 560], [612, 560]]);
  const plato = (x, y, rx, giro) => trazo(`M${x} ${y}V900`, T.negro, 9) + mover(x, y, giro, lleno(elipse(0, 0, rx, 19), T.ocre, `stroke="${T.negro}" stroke-width="8"`) + lleno(elipse(0, -4, 20, 9), T.negro));
  const casco = (x, y, rx, ry, alto, giro) => mover(x, y, giro, lleno(`M${-rx} 0V${alto}A${rx} ${ry} 0 0 0 ${rx} ${alto}V0z`, T.negro, `stroke="${T.negro}" stroke-width="10"`) + lleno(`M${-rx} 0V${alto}A${rx} ${ry} 0 0 0 ${rx} ${alto}V0z`, T.vino) + lleno(elipse(0, 0, rx, ry), T.hueso, `stroke="${T.negro}" stroke-width="9"`));
  const cantante = curva([[392, 330], [386, 276], [410, 226], [462, 204], [516, 220], [544, 272], [548, 340], [574, 420, 1], [500, 420], [470, 372]])
    + curva([[430, 236], [402, 262], [394, 290], [374, 322], [388, 334, 1], [382, 346], [388, 356], [382, 372], [404, 394], [446, 388], [500, 330]])
    + miembro([[470, 370, 38], [480, 430, 46]])
    + curva([[372, 470], [430, 424], [530, 420], [596, 462], [612, 560], [584, 700], [606, 960, 1], [360, 960, 1], [388, 700], [372, 570]]);
  const pie = trazo('M262 960L318 420', T.negro, 13);
  const mic = mover(338, 364, 128, lleno(barra(0, -13, 100, 26, 6), T.negro) + lleno(elipse(0, 0, 26), T.negro) + lleno(elipse(0, 0, 18), T.hueso) + trazo('M-14 -8H14M-14 8H14M-8 -14V14M8 -14V14', T.negro, 4));
  return papel(T.rosa) + lleno(recta([[380, -10], [560, -10], [760, 910], [180, 910]]), T.hueso)
    + lleno(guitarrista, T.rojo)
    + lleno(recta([[182, 960], [190, 700], [202, 960]]), T.rosa)
    + pieza(miembro([[272, 430, 34], [324, 536, 25], [296, 470, 19]]), T.rojo, 5)
    + mover(164, 604, -54, guitarraChica(T.hueso), 0.43)
    + mover(287, 434, -54, serie(4, (i) => pieza(miembro([[-21 + i * 14, 12, 8], [-21 + i * 14, -8, 7]]), T.rojo, 3)))
    + pieza(miembro([[118, 430, 36], [82, 560, 27], [180, 586, 20]]), T.rojo, 5)
    + lleno(elipse(136, 426, 45) + elipse(254, 426, 44), T.rojo)
    + `<g transform="translate(24 0)">` + lleno(baterista, T.rojo)
    + pieza(miembro([[636, 412, 30], [574, 470, 22], [604, 384, 17]]), T.rojo, 4) + trazo('M604 380L560 250', T.negro, 9)
    + pieza(miembro([[776, 412, 30], [846, 474, 23], [804, 520, 18]]), T.rojo, 4) + trazo('M800 520L726 540', T.negro, 9)
    + lleno(elipse(652, 408, 40) + elipse(758, 416, 52), T.rojo)
    + plato(824, 350, 92, 12) + plato(590, 470, 74, -8)
    + casco(812, 604, 74, 20, 62, 4)
    + lleno(elipse(700, 726, 138), T.negro) + lleno(elipse(700, 726, 126), T.vino) + lleno(elipse(700, 726, 106), T.negro) + lleno(elipse(700, 726, 98), T.hueso) + lleno(elipse(736, 756, 22), T.negro)
    + casco(690, 548, 62, 18, 58, -5) + '</g>'
    + `<g transform="translate(56 0)">` + pie + lleno(cantante, T.negro) + lleno(recta([[474, 970], [486, 730], [500, 970]]), T.hueso) + mic
    + pieza(miembro([[566, 480, 44], [520, 604, 34], [366, 486, 25]]), T.negro, 4, T.hueso) + lleno(elipse(540, 494, 80), T.negro)
    + pieza(miembro([[392, 500, 36], [330, 590, 29], [328, 520, 22]]), T.negro, 4, T.hueso) + lleno(elipse(418, 504, 56), T.negro)
    + mover(352, 448, 38, serie(4, (i) => pieza(miembro([[-16, -24 + i * 16, 9], [16, -24 + i * 16, 9]]), T.negro, 3, T.hueso))) + '</g>';
};

const guitarraAcustica = () => {
  const cuerpo = curva([[-110, 0], [-96, -110], [-20, -178], [70, -170], [150, -132], [210, -128], [290, -140], [352, -96], [372, -24, 1], [372, 24, 1], [352, 96], [290, 140], [210, 128], [150, 132], [70, 170], [-20, 178], [-96, 110]]);
  const boca = 238;
  const dibujo = corrida(lleno(cuerpo, T.ocre), 3, -2) + trazo(cuerpo, T.negro, 9)
    + sombra(cuerpo, [-120, -190, 510, 380], (x, y) => Math.min(0.6, (y - 0.25 * x - 46) / 150), T.negro, 15, 20)
    + recorte(cuerpo, trazo(cuerpo, T.hueso, 26) + trazo(cuerpo, T.negro, 10))
    + lleno(elipse(boca, 0, 66), T.negro) + trazo(elipse(boca, 0, 56), T.hueso, 6) + trazo(elipse(boca, 0, 48), T.ocre, 5) + lleno(elipse(boca, 0, 43), T.negro)
    + mastil({ escala: 650, trastes: 19, junta: 282, w0: 30, w1: 26, cuerdas: 6, sep0: 11.4, sep1: 8.6, desde: 0, r: 0, marca: 'none' })
    + lleno(barra(-24, -50, 34, 100, 4), T.negro) + lleno(barra(3, -36, 5, 72, 1), T.hueso)
    + serie(6, (i) => { const y = n((i - 2.5) * 11.4); return trazo(`M5 ${y}H288`, T.hueso, 3.4 - i * 0.22) + trazo(`M-16 ${y}H3`, T.hueso, 4.4); });
  const dedo = (pts, borde = 5) => pieza(miembro(pts), T.hueso, borde);
  const mano = dedo([[70, -76, 13], [66, -34, 11], [58, -10, 8]], 4)
    + dedo([[86, -78, 16], [90, -26, 13], [78, 20, 9.5]]) + dedo([[112, -80, 17], [120, -20, 14], [106, 12, 10]]) + dedo([[138, -84, 17], [150, -32, 14], [138, -2, 10]])
    + pieza(miembro([[52, -186, 31], [84, -112, 34], [112, -98, 32]]) + miembro([[78, -96, 22], [134, -98, 22]]) + miembro([[104, -118, 26], [160, -84, 16], [184, -40, 12], [186, -26, 9]]), T.hueso, 5)
    + trazo('M136 -76Q148 -78 156 -68M100 -70Q112 -76 122 -70', T.negro, 4)
    + pieza(miembro([[-130, -350, 86], [-10, -270, 66], [48, -196, 43]]), T.negro, 5, T.petroleo);
  return papel(T.petroleo)
    + lleno(curva([[-60, 200], [120, 90], [260, -60, 1], [560, -60, 1], [640, 110], [760, 230], [800, 460], [720, 960], [-60, 960]]), T.negro)
    + mover(232, 580, -20, dibujo + mano, 1.62);
};

const salto = () => {
  const zapatilla = (x, y, giro) => mover(x, y, giro,
    lleno(curva([[-30, -30, 1], [26, -30, 1], [40, 2], [84, 18], [104, 40], [102, 52, 1], [-36, 52, 1], [-40, 10]]), T.negro)
    + lleno(curva([[-42, 44, 1], [110, 44, 1], [110, 62], [96, 68, 1], [-34, 68, 1], [-44, 62]]), T.hueso)
    + lleno(curva([[72, 44, 1], [74, 20, 1], [98, 30], [108, 45, 1]]), T.hueso) + trazo('M36 4L48 -8M48 10L62 0', T.hueso, 6));
  const pelo = curva([[496, 150, 1], [500, 112], [466, 88], [410, 84], [340, 66], [270, 78], [186, 56, 1], [230, 100], [280, 116], [196, 138, 1], [262, 160], [330, 160], [284, 196, 1], [350, 198], [424, 192], [452, 150]]);
  const cuerpo = miembro([[446, 142, 50], [456, 172, 37]]) + miembro([[436, 206, 25], [430, 262, 36]])
    + curva([[346, 284], [430, 238], [516, 270], [528, 350], [516, 490], [394, 490], [360, 370]]) + pelo;
  const piernas = miembro([[432, 480, 58], [326, 622, 44], [176, 590, 27]]) + miembro([[486, 476, 58], [652, 526, 44], [764, 636, 27]]);
  return papel(T.rojo)
    + trama([0, 830, 900, 70], (x, y) => (y - 836) / 90, T.negro, 24)
    + mover(26, 146, 0, zapatilla(158, 586, 78) + zapatilla(778, 652, -28) + lleno(cuerpo + piernas, T.negro)
      + lleno(miembro([[504, 296, 34], [622, 352, 26], [712, 282, 20]]), T.negro)
      + mover(416, 424, -27, guitarraChica(T.hueso), 0.76)
      + lleno(miembro([[690, 306, 20], [708, 282, 25]]), T.negro)
      + pieza(miembro([[366, 306, 36], [262, 398, 28], [390, 428, 21], [436, 416, 24]]), T.negro, 4, T.hueso) + lleno(elipse(376, 300, 44), T.negro), 0.93);
};

const humo = () => {
  const banco = (y, tinta, bultos) => lleno(recta([[-10, y], [-10, 960], [910, 960], [910, y]]) + bultos.map(([x, rx, ry]) => elipse(x, y + 6, rx, ry)).join(''), tinta);
  const cuerpo = curva([[412, 360, 1], [496, 360, 1], [506, 416], [570, 440], [640, 470], [672, 540], [660, 660, 1], [600, 640, 1], [606, 960, 1], [298, 960, 1], [304, 660, 1], [244, 640], [236, 540], [264, 474], [334, 440], [400, 416]]);
  const pelo = curva([[452, 156], [518, 172], [556, 226], [564, 300], [580, 398, 1], [548, 384, 1], [536, 428, 1], [504, 396, 1], [478, 446, 1], [446, 402, 1], [414, 434, 1], [392, 392, 1], [348, 408, 1], [350, 300], [356, 224], [396, 172]]);
  return papel(T.vino) + lleno(recta([[300, -20], [600, -20], [850, 920], [50, 920]]), T.rosa)
    + banco(760, T.hueso, [[40, 130, 60], [230, 120, 34], [660, 130, 40], [850, 120, 70]])
    + mover(0, 50, 0,
      lleno(cuerpo, T.negro) + lleno(pelo, T.negro) + ['M456 200Q470 290 462 380', 'M412 218Q392 300 396 366', 'M504 212Q528 290 524 370'].map((d) => trazo(d, T.rosa, 6)).join('')
      + pieza(miembro([[626, 510, 44], [700, 612, 34], [714, 520, 25]]), T.negro, 4, T.rosa) + lleno(elipse(612, 494, 54), T.negro)
      + mover(400, 616, -22, guitarraChica(T.hueso, { golpeador: false }), 0.78)
      + serie(4, (i) => mover(668 + i * 25, 516 - i * 10, -22, pieza(miembro([[4, 30, 11], [2, 0, 11], [0, -16, 9]]), T.negro, 3, T.rosa)))
      + pieza(miembro([[286, 500, 46], [214, 622, 34], [330, 636, 24], [396, 612, 22]]) + miembro([[396, 610, 20], [430, 618, 10], [436, 636, 8]]), T.negro, 6, T.rosa) + lleno(elipse(296, 492, 54), T.negro))
    + banco(806, T.rosa, [[120, 170, 54], [330, 90, 26], [520, 150, 58], [780, 150, 40]])
    + banco(866, T.hueso, [[20, 100, 30], [250, 150, 44], [470, 100, 24], [700, 160, 50], [890, 80, 30]]);
};

export default {
  guitarra: guitarraElectrica,
  guitarraazul: guitarraOffset,
  voz,
  grito,
  bateria,
  bajo,
  amplificador,
  publico,
  banda,
  criolla: guitarraAcustica,
  salto,
  humo,
};
