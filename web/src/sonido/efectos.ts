// Los efectos de la mesa: cartas, bombo, guitarra y la loba.
import { bombo, golpe, listo, pulsar, rasguear, soplo, type Motor } from "./motor";

export type Efecto =
  | "mezclar"
  | "corte"
  | "repartir"
  | "robar"
  | "tirar"
  | "bajar"
  | "sopar"
  | "pasar"
  | "tapar"
  | "festejo"
  | "turno"
  | "tic"
  | "afuera"
  | "ganador"
  | "uh"
  | "suerte"
  | "dale"
  | "cerre"
  | "mate"
  | "aullido";

const azar = (a: number, b: number) => a + Math.random() * (b - a);

// Acordes de guitarra (notas MIDI, de la sexta a la primera cuerda).
const LA_MAYOR = [45, 52, 57, 61, 64];
const LA_MENOR = [45, 52, 57, 60, 64];
const MI_SIETE = [40, 47, 50, 56, 59, 64];

/** Una carta que se desliza sobre el paño. */
function carta(m: Motor, t: number, vol = 0.5) {
  soplo(m, m.efectos, { t, dur: azar(0.09, 0.13), vol: vol * 1.5, desde: azar(1600, 2200), hasta: azar(4200, 5600), q: 0.8 });
}

/** La carta que golpea la mesa de madera. */
function mesa(m: Motor, t: number, vol = 0.5) {
  golpe(m, m.efectos, t, 190, 80, 0.12, vol * 0.8);
  soplo(m, m.efectos, { t, dur: 0.06, vol: vol * 0.5, tipo: "lowpass", desde: 900 });
}

/** El mazo que se abre y se junta: un montón de cartitas seguidas. */
function hojear(m: Motor, t: number, cuantas: number, vol = 0.35) {
  let x = t;
  for (let i = 0; i < cuantas; i++) {
    soplo(m, m.efectos, { t: x, dur: 0.025, vol: vol * azar(0.6, 1), desde: azar(2500, 5000), q: 2.5 });
    x += azar(0.014, 0.024);
  }
  return x;
}

/** La loba: un "auuu" con dos formantes y vibrato. */
function aullar(m: Motor, t: number, vol = 0.5, tono = 1) {
  const { ctx } = m;
  const dur = 2.1;
  const voz = ctx.createGain();
  voz.gain.setValueAtTime(0.0001, t);
  voz.gain.exponentialRampToValueAtTime(vol, t + 0.3);
  voz.gain.setValueAtTime(vol, t + 1.3);
  voz.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  const f1 = ctx.createBiquadFilter();
  f1.type = "bandpass";
  f1.Q.value = 5;
  f1.frequency.setValueAtTime(750, t); // "a"
  f1.frequency.exponentialRampToValueAtTime(420, t + 0.45); // "uuu"
  const f2 = ctx.createBiquadFilter();
  f2.type = "bandpass";
  f2.Q.value = 7;
  f2.frequency.setValueAtTime(1150, t);
  f2.frequency.exponentialRampToValueAtTime(820, t + 0.45);
  const mezcla = ctx.createGain();
  mezcla.gain.value = 3.2;
  f1.connect(mezcla);
  f2.connect(mezcla);
  mezcla.connect(voz).connect(m.efectos);

  const vib = ctx.createOscillator();
  vib.frequency.value = 5.2;
  const vibG = ctx.createGain();
  vibG.gain.setValueAtTime(0, t);
  vibG.gain.linearRampToValueAtTime(14 * tono, t + 0.8);
  vib.connect(vibG);

  for (const [forma, det] of [["sawtooth", 0], ["triangle", 6]] as const) {
    const o = ctx.createOscillator();
    o.type = forma;
    o.detune.value = det;
    const fr = o.frequency;
    fr.setValueAtTime(300 * tono, t);
    fr.exponentialRampToValueAtTime(540 * tono, t + 0.5);
    fr.linearRampToValueAtTime(590 * tono, t + 1.2);
    fr.exponentialRampToValueAtTime(360 * tono, t + dur);
    vibG.connect(fr);
    o.connect(f1);
    o.connect(f2);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  vib.start(t);
  vib.stop(t + dur + 0.05);
  // El aire de la loba.
  soplo(m, m.efectos, { t, dur, vol: vol * 0.08, desde: 1200, q: 0.7, ataque: 0.3 });
}

/** Un "¡uh!" de la gente: una voz que cae. */
function uh(m: Motor, t: number, vol = 0.5) {
  const { ctx } = m;
  const o = ctx.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(240, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.45);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 380;
  f.Q.value = 4;
  const f2 = ctx.createBiquadFilter();
  f2.type = "bandpass";
  f2.frequency.value = 900;
  f2.Q.value = 6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol * 3, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(f).connect(g);
  o.connect(f2).connect(g);
  g.connect(m.efectos);
  o.start(t);
  o.stop(t + 0.55);
}

/** El sorbo del mate: ruido que sube y burbujea. */
function mate(m: Motor, t: number, vol = 0.8) {
  const { gain, filtro } = soplo(m, m.efectos, { t, dur: 0.9, vol, desde: 500, hasta: 1700, q: 3, ataque: 0.08 });
  // El gorgoteo: la bombilla chupando aire entre la yerba.
  let x = t + 0.1;
  while (x < t + 0.8) {
    gain.gain.setValueAtTime(vol * azar(0.15, 1), x);
    filtro.Q.setValueAtTime(azar(2, 7), x);
    x += azar(0.03, 0.07);
  }
}

const programas: Record<Efecto, (m: Motor, t: number) => void> = {
  mezclar: (m, t) => {
    const x = hojear(m, t, 26);
    mesa(m, x + 0.05, 0.4);
  },
  corte: (m, t) => {
    soplo(m, m.efectos, { t, dur: 0.25, vol: 0.4, desde: 1800, hasta: 3800 });
    mesa(m, t + 0.35, 0.5);
  },
  repartir: (m, t) => carta(m, t, 0.32),
  robar: (m, t) => carta(m, t, 0.5),
  tirar: (m, t) => {
    carta(m, t, 0.45);
    mesa(m, t + 0.32, 0.55);
  },
  bajar: (m, t) => {
    carta(m, t, 0.4);
    carta(m, t + 0.07, 0.35);
    mesa(m, t + 0.4, 0.45);
  },
  sopar: (m, t) => {
    carta(m, t, 0.4);
    soplo(m, m.efectos, { t: t + 0.4, dur: 0.04, vol: 0.45, desde: 2600, q: 4 });
  },
  pasar: (m, t) => {
    // Toc, toc: golpecito en la mesa con los nudillos.
    golpe(m, m.efectos, t, 420, 200, 0.09, 0.5, "triangle");
    golpe(m, m.efectos, t + 0.16, 400, 190, 0.09, 0.45, "triangle");
  },
  tapar: (m, t) => {
    mesa(m, t + 0.45, 0.8);
    bombo(m, m.efectos, t + 0.45, 0.7);
    aullar(m, t + 0.75, 0.5);
  },
  festejo: (m, t) => {
    [0, 0.2, 0.4].forEach((d) => bombo(m, m.efectos, t + d, 0.6, d > 0.1 && d < 0.3));
    rasguear(m, m.efectos, MI_SIETE, t + 0.6, 0.35);
    rasguear(m, m.efectos, LA_MAYOR, t + 1.0, 0.4);
    [69, 73, 76, 81].forEach((n, i) => pulsar(m, m.efectos, n, t + 1.2 + i * 0.09, 0.3));
  },
  turno: (m, t) => {
    pulsar(m, m.efectos, 76, t, 0.3);
    pulsar(m, m.efectos, 81, t + 0.13, 0.32);
  },
  tic: (m, t) => golpe(m, m.efectos, t, 1300, 900, 0.04, 0.18, "triangle"),
  afuera: (m, t) => {
    [69, 65, 64].forEach((n, i) => pulsar(m, m.efectos, n, t + i * 0.32, 0.4));
    bombo(m, m.efectos, t + 1.0, 0.5);
  },
  ganador: (m, t) => {
    bombo(m, m.efectos, t, 0.6);
    rasguear(m, m.efectos, LA_MAYOR, t, 0.35);
    rasguear(m, m.efectos, LA_MAYOR, t + 0.3, 0.3, true);
    rasguear(m, m.efectos, MI_SIETE, t + 0.6, 0.35);
    bombo(m, m.efectos, t + 0.9, 0.6);
    rasguear(m, m.efectos, LA_MAYOR, t + 0.9, 0.4);
    [69, 73, 76, 81, 85].forEach((n, i) => pulsar(m, m.efectos, n, t + 1.2 + i * 0.08, 0.28));
    aullar(m, t + 1.6, 0.35, 1.1);
  },
  uh: (m, t) => uh(m, t, 0.5),
  suerte: (m, t) => [76, 80, 83, 88].forEach((n, i) => pulsar(m, m.efectos, n, t + i * 0.07, 0.3)),
  dale: (m, t) => {
    bombo(m, m.efectos, t, 0.6);
    bombo(m, m.efectos, t + 0.18, 0.35, true);
    bombo(m, m.efectos, t + 0.36, 0.6);
  },
  cerre: (m, t) => {
    rasguear(m, m.efectos, LA_MENOR, t, 0.4);
    bombo(m, m.efectos, t, 0.7);
    mesa(m, t, 0.6);
  },
  mate: (m, t) => mate(m, t),
  aullido: (m, t) => aullar(m, t, 0.45),
};

/** Hace sonar un efecto ahora, o dentro de `enMs`. Si el sonido no arrancó, no hace nada. */
export function sonar(efecto: Efecto, enMs = 0) {
  const m = listo();
  if (!m) return;
  programas[efecto](m, m.ctx.currentTime + 0.01 + enMs / 1000);
}

export const esEfecto = (x: string): x is Efecto => Object.hasOwn(programas, x);
