import type { DragEvent, MouseEvent } from "react";
import type { Card } from "../protocol/game";
import { esJoker, esRoja } from "./escalera";

const SUITS = ["", "♠", "♥", "♦", "♣"];
const RANKS: Record<number, string> = { 1: "A", 11: "J", 12: "Q", 13: "K" };

// Cada carta queda apenas torcida, siempre igual, como si estuviera tirada a mano.
const tilt = (id: number) => `${(((id * 37) % 7) - 3) * 0.7}deg`;

const LOBA =
  "M40 100 L42 72 Q39 52 44 40 L37 24 L29 9 L36 11 L41 16 L43 7 L47 16 L50 9 L51 20 Q58 31 61 44 Q71 58 74 76 Q78 94 70 100 Z M70 94 Q90 98 97 84 Q93 93 78 90 Z";

interface Props {
  c: Card;
  mini?: boolean;
  sel?: boolean;
  libre?: boolean; // joker que se puede mover
  arrastrable?: boolean;
  onClick?: (e: MouseEvent) => void;
  onDragStart?: (e: DragEvent) => void;
  onDragEnd?: () => void;
  onDragOver?: (e: DragEvent) => void;
  onDrop?: (e: DragEvent) => void;
  titulo?: string;
}

export function Carta({ c, mini, sel, libre, arrastrable, onClick, onDragStart, onDragEnd, onDragOver, onDrop, titulo }: Props) {
  const joker = esJoker(c);
  const rank = joker ? "JK" : RANKS[c.rank] ?? String(c.rank);
  const suit = joker ? "" : SUITS[c.suit];
  const clases = ["carta", mini && "mini", sel && "sel", libre && "libre", joker ? "joker" : esRoja(c) ? "roja" : "negra", (onClick || arrastrable) && "activa"];
  return (
    <div
      className={clases.filter(Boolean).join(" ")}
      style={{ ["--tilt" as string]: tilt(c.id) }}
      draggable={arrastrable}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      title={titulo}
      role={onClick ? "button" : undefined}
      aria-label={joker ? "Joker" : `${rank} de ${["", "picas", "corazones", "diamantes", "tréboles"][c.suit]}`}
      aria-pressed={onClick ? !!sel : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick(e as unknown as MouseEvent) : undefined}
    >
      <span className="esquina">
        {rank}
        <br />
        {suit}
      </span>
      {joker ? (
        <svg className="loba" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="72" cy="22" r="14" className="luna" />
          <path d={LOBA} transform="translate(100 0) scale(-1 1)" />
        </svg>
      ) : (
        <span className="centro-palo">{suit}</span>
      )}
      <span className="esquina abajo">
        {rank}
        <br />
        {suit}
      </span>
    </div>
  );
}

export function Dorso({ mini, onClick, titulo }: { mini?: boolean; onClick?: () => void; titulo?: string }) {
  return <div className={`carta dorso${mini ? " mini" : ""}${onClick ? " activa" : ""}`} onClick={onClick} title={titulo} />;
}
