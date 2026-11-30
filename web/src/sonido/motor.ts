// El motor de sonido: todo se sintetiza en el navegador, sin archivos de audio.
// Los navegadores no dejan sonar nada hasta que la persona toca algo, así que
// el contexto se crea con el primer clic o tecla.
import { ajustes, suscribir } from "./ajustes";

export interface Motor {
  ctx: AudioContext;
  musica: GainNode; // bus de la música
  efectos: GainNode; // bus de los efectos
  ruido: AudioBuffer;
}

let motor: Motor | null = null;
const alArrancar: Array<(m: Motor) => void> = [];

/** Corre `f` cuando el sonido esté listo (o ya, si lo está). */
export function cuandoSuene(f: (m: Motor) => void) {
  if (motor) f(motor);
  else alArrancar.push(f);
}

export const listo = (): Motor | null => (motor && motor.ctx.state === "running" ? motor : null);

const VOL_MUSICA = 0.32; // la música va de fondo, por debajo de todo

function aplicarVolumen() {
  if (!motor) return;
  const a = ajustes();
  const t = motor.ctx.currentTime;
  motor.musica.gain.setTargetAtTime(a.mudo ? 0 : a.musica * a.musica * VOL_MUSICA, t, 0.15);
  motor.efectos.gain.setTargetAtTime(a.mudo ? 0 : a.efectos * a.efectos, t, 0.05);
}

/** Una sala chica: ruido que se apaga, para que nada suene seco. */
function sala(ctx: AudioContext, segundos: number) {
  const len = Math.floor(ctx.sampleRate * segundos);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

function crear(): Motor | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const maestro = ctx.createDynamicsCompressor();
  maestro.threshold.value = -14;
  maestro.ratio.value = 4;
  maestro.connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = sala(ctx, 1.6);
  const humedo = ctx.createGain();
  humedo.gain.value = 0.22;
  reverb.connect(humedo).connect(maestro);

  const musica = ctx.createGain();
  const tibio = ctx.createBiquadFilter(); // guitarra de madera, sin brillo de más
  tibio.type = "lowpass";
  tibio.frequency.value = 3800;
  musica.connect(tibio);
  tibio.connect(maestro);
  tibio.connect(reverb);

  const efectos = ctx.createGain();
  efectos.connect(maestro);
  const envio = ctx.createGain();
  envio.gain.value = 0.5;
  efectos.connect(envio).connect(reverb);

  const ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  musica.gain.value = 0;
  efectos.gain.value = 0;
  return { ctx, musica, efectos, ruido };
}

function despertar() {
  if (!motor) {
    motor = crear();
    if (!motor) return;
    suscribir(aplicarVolumen);
    aplicarVolumen();
    // Con la pestaña escondida el reloj del navegador se frena: mejor pausar todo.
    document.addEventListener("visibilitychange", () => {
      if (!motor) return;
      if (document.hidden) void motor.ctx.suspend();
      else void motor.ctx.resume();
    });
    alArrancar.splice(0).forEach((f) => f(motor!));
  }
  if (motor.ctx.state === "suspended" && !document.hidden) void motor.ctx.resume();
}

/** Escucha el primer gesto de la persona para habilitar el sonido. */
export function desbloquear() {
  const opts = { capture: true, passive: true } as const;
  addEventListener("pointerdown", despertar, opts);
  addEventListener("keydown", despertar, opts);
}

// ---------- Instrumentos ----------

const cuerdas = new Map<number, AudioBuffer>();
export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Cuerda de nylon pulsada (Karplus-Strong), calculada una vez por nota. */
function cuerda(ctx: AudioContext, midi: number): AudioBuffer {
  const ya = cuerdas.get(midi);
  if (ya) return ya;
  const f = hz(midi);
  const sr = ctx.sampleRate;
  const dur = midi < 52 ? 2.6 : midi < 64 ? 2 : 1.5;
  const len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / f));
  const anillo = new Float32Array(N);
  let prev = 0;
  for (let i = 0; i < N; i++) {
    // Ruido suavizado: la yema del dedo, no la púa.
    prev += (Math.random() * 2 - 1 - prev) * 0.55;
    anillo[i] = prev;
  }
  const t60 = Math.max(0.9, Math.min(3, 3.2 - (f - 80) / 260));
  const caida = Math.pow(0.001, 1 / (f * t60));
  let idx = 0;
  let max = 0;
  for (let i = 0; i < len; i++) {
    const a = anillo[idx];
    const b = anillo[(idx + 1) % N];
    const v = caida * 0.5 * (a + b);
    anillo[idx] = v;
    d[i] = a;
    if (Math.abs(a) > max) max = Math.abs(a);
    idx = (idx + 1) % N;
  }
  if (max > 0) for (let i = 0; i < len; i++) d[i] /= max;
  cuerdas.set(midi, buf);
  return buf;
}

/** Una nota de guitarra criolla. */
export function pulsar(m: Motor, bus: AudioNode, midi: number, t: number, vol: number, apagar?: number) {
  const src = m.ctx.createBufferSource();
  src.buffer = cuerda(m.ctx, midi);
  const g = m.ctx.createGain();
  g.gain.value = vol;
  if (apagar) {
    g.gain.setValueAtTime(vol, t + apagar);
    g.gain.exponentialRampToValueAtTime(0.001, t + apagar + 0.06);
  }
  src.connect(g).connect(bus);
  src.start(t);
  src.stop(t + (apagar ? apagar + 0.08 : src.buffer.duration));
}

/** Rasguido: las cuerdas una atrás de otra, para abajo o para arriba. */
export function rasguear(m: Motor, bus: AudioNode, notas: number[], t: number, vol: number, arriba = false, paso = 0.014) {
  const orden = arriba ? [...notas].reverse() : notas;
  orden.forEach((n, i) => pulsar(m, bus, n, t + i * paso, vol * (arriba ? 0.75 : 1)));
}

interface Soplo {
  t: number;
  dur: number;
  vol: number;
  tipo?: BiquadFilterType;
  desde: number; // Hz del filtro al empezar
  hasta?: number; // y al terminar
  q?: number;
  ataque?: number;
}

/** Ruido filtrado con envolvente: cartas que se deslizan, golpes, sorbos. */
export function soplo(m: Motor, bus: AudioNode, s: Soplo) {
  const { ctx } = m;
  const src = ctx.createBufferSource();
  src.buffer = m.ruido;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = s.tipo ?? "bandpass";
  f.Q.value = s.q ?? 0.9;
  f.frequency.setValueAtTime(s.desde, s.t);
  if (s.hasta) f.frequency.exponentialRampToValueAtTime(s.hasta, s.t + s.dur);
  const g = ctx.createGain();
  const at = s.ataque ?? 0.008;
  g.gain.setValueAtTime(0.0001, s.t);
  g.gain.exponentialRampToValueAtTime(Math.max(s.vol, 0.0002), s.t + at);
  g.gain.exponentialRampToValueAtTime(0.0001, s.t + s.dur);
  src.connect(f).connect(g).connect(bus);
  src.start(s.t, Math.random() * 0.5);
  src.stop(s.t + s.dur + 0.02);
  return { filtro: f, gain: g };
}

/** Un tono que cae: el parche del bombo, un golpe en la mesa. */
export function golpe(m: Motor, bus: AudioNode, t: number, desde: number, hasta: number, dur: number, vol: number, forma: OscillatorType = "sine") {
  const { ctx } = m;
  const o = ctx.createOscillator();
  o.type = forma;
  o.frequency.setValueAtTime(desde, t);
  o.frequency.exponentialRampToValueAtTime(hasta, t + dur * 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Bombo legüero: el parche (grave) o el aro (madera). */
export function bombo(m: Motor, bus: AudioNode, t: number, vol: number, aro = false) {
  if (aro) {
    soplo(m, bus, { t, dur: 0.05, vol: vol * 0.9, desde: 1900, q: 3 });
    golpe(m, bus, t, 820, 600, 0.05, vol * 0.4, "triangle");
    return;
  }
  golpe(m, bus, t, 105, 48, 0.55, vol);
  soplo(m, bus, { t, dur: 0.12, vol: vol * 0.35, tipo: "lowpass", desde: 380 });
}
