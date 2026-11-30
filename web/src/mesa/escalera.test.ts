import { describe, expect, it } from "vitest";
import type { Card, Meld } from "../protocol/game";
import { armarEscalera, detectarJugada, etiqueta, moverJoker, ordenarPorNumero, soparEscalera } from "./escalera";

// "A♥", "10♠", "K♦" o "JK1"; un ' toma la gemela del segundo mazo, como en los tests de Go.
const SUIT: Record<string, number> = { "♠": 1, "♥": 2, "♦": 3, "♣": 4 };
const RANK: Record<string, number> = { A: 1, J: 11, Q: 12, K: 13 };
function c(s: string): Card {
  if (s.startsWith("JK")) return { id: 103 + Number(s.slice(2)), rank: 0, suit: 0 };
  const deck = s.endsWith("'") ? 1 : 0;
  const t = s.replace("'", "");
  const suit = SUIT[t.slice(-1)];
  const rank = RANK[t.slice(0, -1)] ?? Number(t.slice(0, -1));
  return { id: deck * 52 + (suit - 1) * 13 + rank - 1, rank, suit };
}
const cs = (s: string) => s.split(" ").map(c);
const txt = (cards: Card[]) => cards.map(etiqueta).join(" ");
const esc = (start: number, s: string): Meld => ({ id: 1, kind: "escalera", owner: 0, start, cards: cs(s) });

describe("armarEscalera", () => {
  it("ordena sin importar el orden en que se eligieron", () => {
    const a = armarEscalera(cs("5♥ 3♥ 4♥"))!;
    expect(a.start).toBe(3);
    expect(txt(a.cards)).toBe("3♥ 4♥ 5♥");
  });
  it("pone el As arriba cuando hay figuras", () => {
    const a = armarEscalera(cs("A♥ K♥ Q♥"))!;
    expect(a.start).toBe(12);
    expect(txt(a.cards)).toBe("Q♥ K♥ A♥");
  });
  it("llena huecos con el joker", () => {
    const a = armarEscalera(cs("3♥ JK1 5♥"))!;
    expect(txt(a.cards)).toBe("3♥ JK 5♥");
  });
  it("no arma con palos mezclados ni con dos jokers juntos", () => {
    expect(armarEscalera(cs("3♥ 4♠ 5♥"))).toBeNull();
    expect(armarEscalera(cs("3♥ JK1 JK2 6♥"))).toBeNull();
  });
});

describe("detectarJugada", () => {
  it("reconoce una pata", () => {
    expect(detectarJugada(cs("K♠ K♥ K♦"))?.kind).toBe("pata");
  });
  it("reconoce una escalera", () => {
    expect(detectarJugada(cs("7♣ 9♣ 8♣"))).toMatchObject({ kind: "escalera", start: 7 });
  });
  it("devuelve null si no hay jugada", () => {
    expect(detectarJugada(cs("K♠ 2♥ 9♦"))).toBeNull();
  });
});

describe("soparEscalera", () => {
  it("agrega a la derecha encerrando el joker (ejemplo de REGLAS)", () => {
    const a = soparEscalera(esc(1, "A♥ 2♥ 3♥ JK1"), cs("6♥ 5♥ 7♥"), "der")!;
    expect(txt(a.cards)).toBe("A♥ 2♥ 3♥ JK 5♥ 6♥ 7♥");
    expect(a.start).toBe(1);
  });
  it("agrega a la izquierda", () => {
    const a = soparEscalera(esc(5, "5♣ 6♣ 7♣"), cs("4♣"), "izq")!;
    expect(a.start).toBe(4);
  });
  it("no pasa del As", () => {
    expect(soparEscalera(esc(12, "Q♥ K♥ A♥"), cs("2♥"), "der")).toBeNull();
  });
});

describe("moverJoker", () => {
  it("pasa el joker libre a la otra punta (ejemplo de REGLAS)", () => {
    const a = moverJoker(esc(3, "3♥ 4♥ JK1"), c("JK1").id)!;
    expect(a.start).toBe(2);
    expect(txt(a.cards)).toBe("JK 3♥ 4♥");
  });
  it("no mueve un joker encerrado", () => {
    expect(moverJoker(esc(1, "A♥ JK1 3♥"), c("JK1").id)).toBeNull();
  });
});

it("ordena por número dejando los jokers al final", () => {
  expect(txt(ordenarPorNumero(cs("JK1 K♠ 2♥ A♦")))).toBe("A♦ 2♥ K♠ JK");
});
