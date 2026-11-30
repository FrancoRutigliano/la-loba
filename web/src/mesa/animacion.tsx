import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Card } from "../protocol/game";
import { drawVillage } from "../scene/village";
import { Carta, Dorso } from "./Carta";

export type Punto = { x: number; y: number };

export function centro(el: Element | null | undefined): Punto | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export interface Origen {
  desde: () => Punto | null;
  via?: () => Punto | null; // pasa por acá antes de llegar (la gemela que toca la pata)
  delay?: number; // ms
}

/**
 * Envuelve una carta: al aparecer viaja desde `origen` hasta su lugar, y si
 * después se mueve (ordenar la mano, correr el joker) se desliza sola.
 */
export function Entra({ origen, children, id }: { origen?: Origen; children: ReactNode; id?: number }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const quieto = useReducedMotion();

  useLayoutEffect(() => {
    const el = scope.current;
    if (!el || !origen || quieto) return;
    const p = origen.desde();
    const yo = centro(el);
    if (!p || !yo) return;
    const v = origen.via?.();
    const xs = v ? [p.x - yo.x, v.x - yo.x, 0] : [p.x - yo.x, 0];
    const ys = v ? [p.y - yo.y, v.y - yo.y, 0] : [p.y - yo.y, 0];
    const delay = (origen.delay ?? 0) / 1000;
    if (delay > 0) el.style.opacity = "0";
    animate(
      el,
      { x: xs, y: ys, rotate: v ? [-12, 6, 0] : [-8, 0], opacity: delay > 0 ? [0, 1] : [1, 1] },
      { duration: v ? 0.85 : 0.45, delay, ease: "easeOut" },
    );
    // Solo al montar: después la carta ya está en su lugar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    // Dos cajas: la de afuera se desliza al reacomodarse; la de adentro hace el viaje de entrada.
    <motion.div className="anim" layout="position" data-id={id} transition={{ layout: { duration: 0.3 } }}>
      <div ref={scope}>{children}</div>
    </motion.div>
  );
}

export interface Vuelo {
  id: number;
  desde: Punto;
  hasta: Punto;
  carta?: Card;
  delay: number;
}

/** Cartas boca abajo que viajan al lugar de otro (cuando roba o se reparte). */
export function Vuelos({ vuelos, quitar }: { vuelos: Vuelo[]; quitar: (id: number) => void }) {
  return (
    <div className="vuelos" aria-hidden="true">
      {vuelos.map((v) => (
        <motion.div
          key={v.id}
          className="vuelo"
          style={{ left: v.desde.x, top: v.desde.y }}
          initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
          animate={{ x: v.hasta.x - v.desde.x, y: v.hasta.y - v.desde.y, opacity: [0, 1, 1, 0], rotate: [0, -10, 4, 0], scale: [1, 1, 0.7, 0.5] }}
          transition={{ delay: v.delay / 1000, duration: 0.5, ease: "easeOut" }}
          onAnimationComplete={() => quitar(v.id)}
        >
          {v.carta ? <Carta c={v.carta} mini /> : <Dorso />}
        </motion.div>
      ))}
    </div>
  );
}

/** El ritual del corte: el mazo se parte en dos y la mitad de arriba pasa abajo. */
export function Corte({ en }: { en: Punto }) {
  return (
    <div className="corte-anim" style={{ left: en.x, top: en.y }} aria-hidden="true">
      <motion.div className="mitad" animate={{ y: [0, 6, 0] }} transition={{ duration: 0.7 }}>
        <Dorso />
      </motion.div>
      <motion.div
        className="mitad"
        animate={{ x: [0, 70, 70, 0], y: [0, -40, 10, 0], rotate: [0, 8, 4, 0], zIndex: [2, 2, 0, 0] }}
        transition={{ duration: 0.7, times: [0, 0.35, 0.7, 1] }}
      >
        <Dorso />
      </motion.div>
    </div>
  );
}

const COLORES = ["#e0b04a", "#b5443a", "#4f8a6b", "#f1ead9", "#4a6fb5"];

/** Lluvia de banderines para festejar (corte justo). */
export function Banderines() {
  const [piezas] = useState(() =>
    Array.from({ length: 40 }, (_, i) => ({
      i,
      x: (Math.random() - 0.5) * 900,
      y: -200 - Math.random() * 260,
      r: (Math.random() - 0.5) * 720,
      c: COLORES[i % COLORES.length],
      d: Math.random() * 0.25,
    })),
  );
  return (
    <div className="banderines" aria-hidden="true">
      {piezas.map((p) => (
        <motion.span
          key={p.i}
          style={{ borderTopColor: p.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 520], rotate: p.r, opacity: [1, 1, 0] }}
          transition={{ duration: 1.8, delay: p.d, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

/** Cartel grande y breve en el medio de la mesa. */
export function Cartel({ texto }: { texto: string | null }) {
  return (
    <AnimatePresence>
      {texto && (
        <motion.div
          key={texto}
          className="cartel"
          role="status"
          initial={{ scale: 0.4, opacity: 0, rotate: -8 }}
          animate={{ scale: 1, opacity: 1, rotate: -3 }}
          exit={{ scale: 1.15, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
        >
          {texto}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** La última carta: llega al pozo y se da vuelta, boca abajo. */
export function Tapada({ c, origen, animar }: { c: Card; origen?: Origen; animar: boolean }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [dorso, setDorso] = useState(!animar);
  const quieto = useReducedMotion();

  useLayoutEffect(() => {
    if (!animar) return;
    if (quieto) {
      setDorso(true);
      return;
    }
    let vivo = true;
    const el = scope.current;
    (async () => {
      const p = origen?.desde();
      const yo = centro(el);
      if (p && yo) await animate(el, { x: [p.x - yo.x, 0], y: [p.y - yo.y, 0] }, { duration: 0.45, ease: "easeOut" });
      await animate(el, { rotateY: [0, 90] }, { duration: 0.22 });
      if (!vivo) return;
      setDorso(true);
      await animate(el, { rotateY: [90, 0] }, { duration: 0.22 });
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={scope} className="anim tapada">
      {dorso ? <Dorso /> : <Carta c={c} />}
    </div>
  );
}

/** El pueblo de noche, dibujado a mano, de fondo detrás de la mesa. */
export function FondoPueblo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dibujar = () => {
      const r = c.getBoundingClientRect();
      if (r.width === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      drawVillage(c, r.width, r.height, dpr, false);
    };
    dibujar();
    let t = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(dibujar, 150);
    });
    ro.observe(c);
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, []);
  return <canvas ref={ref} className="fondo-pueblo" aria-hidden="true" />;
}
