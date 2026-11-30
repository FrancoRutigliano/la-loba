// Música de fondo: una zamba-chacarera de guitarra y bombo que se toca sola,
// en La menor y 6/8, con un poco de azar para que no suene a disco rayado.
import { ajustes } from "./ajustes";
import { bombo, cuandoSuene, pulsar, rasguear, soplo, type Motor } from "./motor";

const CORCHEA = 0.21; // segundos: la negra con punto a ~95

// Voces de guitarra: [bajo, bajo alterno, cuerdas del medio..., la de arriba].
const ACORDES: Record<string, number[]> = {
  Am: [45, 52, 57, 60, 64],
  A7: [45, 52, 55, 61, 64],
  E7: [40, 47, 50, 56, 59],
  Dm: [50, 45, 57, 62, 65],
  G7: [43, 50, 53, 59, 62],
  C: [48, 43, 55, 60, 64],
  F: [41, 48, 57, 60, 65],
};

// Dos vueltas: la primera punteada, la segunda más rasgueada.
const VUELTA = ["Am", "Am", "E7", "E7", "E7", "E7", "Am", "Am", "A7", "Dm", "G7", "C", "F", "Dm", "E7", "Am"];
const COMPASES = VUELTA.length * 2;

const azar = (a: number, b: number) => a + Math.random() * (b - a);
const humano = () => azar(-0.008, 0.012);

function chasquido(m: Motor, t: number, vol: number) {
  // La mano que apaga las cuerdas: el golpe seco del rasguido.
  soplo(m, m.musica, { t, dur: 0.05, vol, desde: 1400, q: 1.2 });
}

function programar(m: Motor, paso: number, t: number) {
  const compas = Math.floor(paso / 6) % COMPASES;
  const e = paso % 6;
  const acorde = ACORDES[VUELTA[compas % VUELTA.length]];
  const [bajo, alterno, ...arriba] = acorde;
  const segunda = compas >= VUELTA.length;
  const rasgueado = segunda ? compas % 2 === 1 : compas % 4 === 3;
  const b = m.musica;

  // Bombo legüero, bien de fondo.
  if (e === 0) bombo(m, b, t, segunda ? 0.5 : 0.38);
  if (e === 3) bombo(m, b, t, 0.16, true);
  if (e === 5 && segunda) bombo(m, b, t, 0.12, true);

  if (rasgueado) {
    const cuerdasTodas = [bajo, ...arriba];
    if (e === 0) rasguear(m, b, cuerdasTodas, t + humano(), 0.42);
    if (e === 2 || e === 5) chasquido(m, t + humano(), 0.18);
    if (e === 3) rasguear(m, b, arriba, t + humano(), 0.34, true);
    if (e === 4) rasguear(m, b, arriba, t + humano(), 0.22, false, 0.01);
    return;
  }

  // Punteo: bajo, cuerdas del medio y la de arriba.
  const v = azar(0.85, 1.1);
  switch (e) {
    case 0:
      pulsar(m, b, bajo, t + humano(), 0.55 * v);
      pulsar(m, b, arriba[arriba.length - 1], t + 0.01, 0.28 * v);
      break;
    case 1:
      pulsar(m, b, arriba[1], t + humano(), 0.3 * v);
      break;
    case 2:
      pulsar(m, b, arriba[2] ?? arriba[1], t + humano(), 0.3 * v);
      break;
    case 3:
      pulsar(m, b, alterno, t + humano(), 0.45 * v);
      break;
    case 4:
      pulsar(m, b, arriba[1], t + humano(), 0.28 * v);
      break;
    case 5:
      // A veces se escapa un adorno una octava arriba.
      if (Math.random() < 0.3) pulsar(m, b, arriba[arriba.length - 1] + 12, t + humano(), 0.2);
      else pulsar(m, b, arriba[2] ?? arriba[0], t + humano(), 0.26 * v);
      break;
  }
}

let reloj = 0;
let siguiente = 0;
let paso = 0;

function tocar(m: Motor) {
  if (reloj) return;
  siguiente = m.ctx.currentTime + 0.3;
  paso = 0;
  // Se programa un poquito adelante para que el navegador no la corte.
  reloj = window.setInterval(() => {
    const a = ajustes();
    if (m.ctx.state !== "running" || a.mudo || a.musica === 0) {
      siguiente = m.ctx.currentTime + 0.2;
      return;
    }
    while (siguiente < m.ctx.currentTime + 0.35) {
      programar(m, paso, siguiente);
      siguiente += CORCHEA;
      paso++;
    }
  }, 80);
}

/** Arranca la música en cuanto el navegador deje sonar. */
export function arrancarMusica() {
  cuandoSuene(tocar);
}
