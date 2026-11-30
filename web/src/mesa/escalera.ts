import type { Card, Meld, Play } from "../protocol/game";

const SUITS = ["", "♠", "♥", "♦", "♣"];
const RANKS: Record<number, string> = { 1: "A", 11: "J", 12: "Q", 13: "K" };

export const esJoker = (c: Card) => c.suit === 0;
export const etiqueta = (c: Card) => (esJoker(c) ? "JK" : `${RANKS[c.rank] ?? c.rank}${SUITS[c.suit]}`);
export const esRoja = (c: Card) => c.suit === 2 || c.suit === 3;

export interface Armado {
  start: number;
  cards: Card[];
}

/**
 * Ordena cartas sueltas como escalera: reales por valor, jokers en los huecos
 * y, si sobran, en las puntas. El As va abajo salvo que haya figuras altas.
 * Devuelve null si no se puede armar; el servidor igual valida todo.
 */
export function armarEscalera(cartas: Card[]): Armado | null {
  const reales = cartas.filter((c) => !esJoker(c));
  const jokers = cartas.filter(esJoker);
  if (reales.length < 2 || reales.some((c) => c.suit !== reales[0].suit)) return null;
  for (const asAlto of [false, true]) {
    const valor = (c: Card) => (c.rank === 1 ? (asAlto ? 14 : 1) : c.rank);
    const orden = [...reales].sort((a, b) => valor(a) - valor(b));
    const vals = orden.map(valor);
    if (new Set(vals).size !== vals.length) continue;
    const min = vals[0], max = vals[vals.length - 1];
    const huecos = max - min + 1 - reales.length;
    if (huecos > jokers.length) continue;
    const libres = [...jokers];
    const out: Card[] = [];
    for (let v = min; v <= max; v++) {
      const real = orden.find((c) => valor(c) === v);
      out.push(real ?? libres.pop()!);
    }
    let start = min;
    if (libres.length > 0 && max < 14) out.push(libres.pop()!);
    if (libres.length > 0 && min > 1) {
      out.unshift(libres.pop()!);
      start--;
    }
    if (libres.length > 0) continue;
    if (out.some((c, i) => i > 0 && esJoker(c) && esJoker(out[i - 1]))) continue;
    return { start, cards: out };
  }
  return null;
}

/** Agrega cartas a una punta de una escalera de la mesa, sin mover sus jokers. */
export function soparEscalera(m: Meld, nuevas: Card[], lado: "izq" | "der"): Armado | null {
  const reales = nuevas.filter((c) => !esJoker(c));
  const jokers = nuevas.filter(esJoker);
  const n = nuevas.length;
  const fin = m.start! + m.cards.length - 1;
  const desde = lado === "izq" ? m.start! - n : fin + 1;
  if (desde < 1 || desde + n - 1 > 14) return null;
  const agregadas: Card[] = [];
  for (let v = desde; v < desde + n; v++) {
    const i = reales.findIndex((c) => c.rank === v || (c.rank === 1 && (v === 1 || v === 14)));
    if (i >= 0) agregadas.push(reales.splice(i, 1)[0]);
    else if (jokers.length > 0) agregadas.push(jokers.pop()!);
    else return null;
  }
  if (lado === "izq") return { start: desde, cards: [...agregadas, ...m.cards] };
  return { start: m.start!, cards: [...m.cards, ...agregadas] };
}

/** Pata o escalera con las cartas elegidas, o null si no se arma ninguna. */
export function detectarJugada(cartas: Card[]): Play | null {
  if (cartas.length === 3 && cartas.every((c) => !esJoker(c) && c.rank === cartas[0].rank)) {
    return { kind: "pata", cards: cartas.map((c) => c.id) };
  }
  const a = armarEscalera(cartas);
  return a ? { kind: "escalera", start: a.start, cards: a.cards.map((c) => c.id) } : null;
}

/** Pasa un joker libre (en una punta) a la otra punta de su escalera. */
export function moverJoker(m: Meld, jokerId: number): Armado | null {
  const i = m.cards.findIndex((c) => c.id === jokerId);
  const last = m.cards.length - 1;
  if (i < 0 || !esJoker(m.cards[i]) || (i !== 0 && i !== last)) return null;
  const cards = i === 0 ? [...m.cards.slice(1), m.cards[0]] : [m.cards[last], ...m.cards.slice(0, last)];
  const start = i === 0 ? m.start! + 1 : m.start! - 1;
  if (start < 1 || start + cards.length - 1 > 14) return null;
  if (cards.some((c, j) => j > 0 && esJoker(c) && esJoker(cards[j - 1]))) return null;
  return { start, cards };
}

/** Un joker está libre si está en una punta de su escalera. */
export const jokerLibre = (m: Meld, i: number) => m.kind === "escalera" && esJoker(m.cards[i]) && (i === 0 || i === m.cards.length - 1);

const rangoBajo = (c: Card) => (esJoker(c) ? 99 : c.rank);
export const ordenarPorPalo = (cs: Card[]) =>
  [...cs].sort((a, b) => (esJoker(a) ? 9 : a.suit) - (esJoker(b) ? 9 : b.suit) || rangoBajo(a) - rangoBajo(b));
export const ordenarPorNumero = (cs: Card[]) =>
  [...cs].sort((a, b) => rangoBajo(a) - rangoBajo(b) || a.suit - b.suit);
