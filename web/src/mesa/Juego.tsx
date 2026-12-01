import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type MouseEvent } from "react";
import type { Card, Meld, Play } from "../protocol/game";
import type { Estado, ReaccionEnviada } from "../protocol/types";
import { Banderines, Cartel, centro, Corte, Entra, FondoPueblo, Tapada, Vuelos, type Origen, type Punto, type Vuelo } from "./animacion";
import { Carta, Dorso } from "./Carta";
import { detectarJugada, jokerLibre, moverJoker, ordenarPorNumero, ordenarPorPalo, soparEscalera } from "./escalera";
import FinMano from "./FinMano";
import Planilla from "./Planilla";
import { esEfecto, sonar } from "../sonido/efectos";

type Send = (type: string, data?: unknown) => void;
type Arrastre = { de: "mano"; ids: number[]; pozo: boolean } | { de: "pozo" } | { de: "joker"; meld: number; id: number };

export const REACCIONES: Record<string, string> = {
  uh: "¡Uh!",
  suerte: "¡Qué suerte!",
  dale: "¡Dale que va!",
  cerre: "¡Te cerré!",
  mate: "Un mate",
  aullido: "¡Auuu!",
};

// Asientos en óvalo: vos abajo y el resto en el orden en que se juega
// (en contra de las agujas del reloj: el que sigue queda a tu derecha).
const angulo = (k: number, n: number) => ((90 - (k * 360) / n) * Math.PI) / 180;
const punto = (ang: number, rx: number, ry: number) => ({ left: `${50 + rx * Math.cos(ang)}%`, top: `${47 + ry * Math.sin(ang)}%` });

const PAUSA_CORTE = 750; // ms del ritual del corte antes de repartir
const PASO_REPARTO = 45; // ms entre carta y carta al repartir
const PAUSA_FIN = 1700; // ms para ver la tapada antes de los puntos

interface Props {
  e: Estado;
  send: Send;
  reaccion: ReaccionEnviada | null;
  avisar: (m: string) => void;
  conectado: boolean;
}

export default function Juego({ e, send, reaccion, avisar, conectado }: Props) {
  const yo = e.asiento;
  const n = e.jugadores.length;
  const miTurno = e.turno === yo;
  const puedoRobar = miTurno && e.fase === "robar";
  const puedoJugar = miTurno && e.fase === "jugar";
  const meTocaCortar = e.fase === "corte" && e.corta === yo;
  const enFin = e.fase === "fin_mano" || e.fase === "fin_partida";

  const [sel, setSel] = useState<number[]>([]);
  const [pozoSel, setPozoSel] = useState(false);
  const [orden, setOrden] = useState<number[]>([]);
  const [verPlanilla, setVerPlanilla] = useState(false);
  const [verFin, setVerFin] = useState(enFin);
  const [ahora, setAhora] = useState(() => Date.now());
  const [burbujas, setBurbujas] = useState<Record<number, string>>({});
  const [sobre, setSobre] = useState<string | null>(null);
  const [vuelos, setVuelos] = useState<Vuelo[]>([]);
  const [corte, setCorte] = useState<{ en: Punto; exacto: boolean; seq: number } | null>(null);
  const [cartel, setCartel] = useState<string | null>(null);
  const arrastre = useRef<Arrastre | null>(null);
  const mazoRef = useRef<HTMLDivElement>(null);
  const pozoRef = useRef<HTMLDivElement>(null);
  const manoRef = useRef<HTMLDivElement>(null);
  const rectsMano = useRef(new Map<number, Punto>());
  const idVuelo = useRef(0);

  // Cada evento del servidor se anima una sola vez; al entrar o reconectar no se repite.
  const ev = e.evento ?? null;
  // El arranque llega justo cuando se monta la mesa: ese sí se escucha (la mezcla y tu turno).
  const recienArranca = ev?.tipo === "arranco";
  const seqVisto = useRef<number>(recienArranca ? 0 : (ev?.seq ?? 0));
  const animar = !!ev && ev.seq > seqVisto.current;

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // Tu orden de la mano se respeta; las cartas nuevas van al final.
  useEffect(() => {
    const ids = e.tuMano.map((c) => c.id);
    setOrden((prev) => [...prev.filter((id) => ids.includes(id)), ...ids.filter((id) => !prev.includes(id))]);
    setSel((s) => s.filter((id) => ids.includes(id)));
  }, [e.tuMano]);
  useEffect(() => {
    if (!puedoRobar) setPozoSel(false);
  }, [puedoRobar]);

  // Dónde estaba cada carta de tu mano, para que salga volando desde ahí.
  useLayoutEffect(() => {
    const m = new Map<number, Punto>();
    manoRef.current?.querySelectorAll<HTMLElement>("[data-id]").forEach((el) => {
      const p = centro(el);
      if (p) m.set(Number(el.dataset.id), p);
    });
    rectsMano.current = m;
  });

  // Los puntos aparecen después de ver cómo se tapa el pozo.
  useEffect(() => {
    if (!enFin) {
      setVerFin(false);
      return;
    }
    const t = setTimeout(() => setVerFin(true), PAUSA_FIN);
    return () => clearTimeout(t);
  }, [enFin]);

  useEffect(() => {
    if (!reaccion) return;
    const { asiento, tipo } = reaccion;
    setBurbujas((b) => ({ ...b, [asiento]: REACCIONES[tipo] ?? tipo }));
    if (esEfecto(tipo)) sonar(tipo);
    setTimeout(() => setBurbujas((b) => {
      const c = { ...b };
      delete c[asiento];
      return c;
    }), 2600);
  }, [reaccion]);

  const nombre = (i: number) => e.jugadores[i]?.nombre ?? "?";
  const lugar = (i: number) => (i === yo ? centro(manoRef.current) : centro(document.querySelector(`[data-asiento="${i}"]`)));
  // Orden en que se reparte: desde el que corta, salteando a los que quedaron afuera.
  const reparto: number[] = [];
  for (let k = 0; k < n; k++) {
    const s = (e.corta + k) % n;
    if (!e.jugadores[s]?.afuera) reparto.push(s);
  }

  // Animaciones que no son de una carta que aparece: vuelos, corte, carteles.
  useEffect(() => {
    if (!animar || !ev) return;
    seqVisto.current = ev.seq;
    const mazo = centro(mazoRef.current);
    const nuevos: Vuelo[] = [];
    const volar = (hacia: number, delay: number) => {
      const hasta = lugar(hacia);
      if (mazo && hasta) nuevos.push({ id: ++idVuelo.current, desde: mazo, hasta, delay });
    };
    switch (ev.tipo) {
      case "arranco":
        sonar("mezclar");
        break;
      case "nueva_mano":
        setCartel(`Mano ${e.mano}`);
        sonar("mezclar");
        break;
      case "corte":
        if (mazo) setCorte({ en: mazo, exacto: ev.exacto ?? false, seq: ev.seq });
        sonar("corte");
        // Una de cada dos cartas del reparto suena; todas juntas serían una lluvia.
        for (let k = 0; k < 9 * reparto.length; k += 2) sonar("repartir", PAUSA_CORTE + k * PASO_REPARTO);
        if (ev.exacto) {
          setCartel(`¡${nombre(ev.asiento)} cortó justo! −30`);
          sonar("festejo", 250);
        }
        reparto.forEach((s, j) => {
          if (s === yo) return;
          for (let k = 0; k < 9; k++) volar(s, PAUSA_CORTE + (k * reparto.length + j) * PASO_REPARTO);
        });
        break;
      case "robo":
      case "tiempo":
        if (ev.asiento !== yo) volar(ev.asiento, 0);
        sonar("robar");
        if (ev.tipo === "tiempo") sonar("tirar", 300);
        break;
      case "levanto_pozo":
      case "jugo":
        sonar(ev.jugada?.kind.startsWith("sope") ? "sopar" : "bajar");
        break;
      case "descarto":
        sonar("tirar");
        break;
      case "paso":
        sonar("pasar");
        break;
      case "tapo":
        setCartel(`¡${nombre(ev.asiento)} tapó el pozo!`);
        sonar("tapar");
        break;
    }
    if (nuevos.length) setVuelos((v) => [...v, ...nuevos]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ev?.seq]);
  useEffect(() => {
    if (!corte) return;
    const t = setTimeout(() => setCorte(null), corte.exacto ? 2200 : PAUSA_CORTE);
    return () => clearTimeout(t);
  }, [corte]);
  useEffect(() => {
    if (!cartel) return;
    const t = setTimeout(() => setCartel(null), 1800);
    return () => clearTimeout(t);
  }, [cartel]);

  // De dónde sale una carta que aparece en la mesa (jugada o pozo).
  const origenMesa = (id: number): Punto | null => {
    if (!ev) return null;
    if (ev.tipo === "levanto_pozo" && ev.carta?.id === id) return centro(pozoRef.current);
    if (ev.asiento === yo) return rectsMano.current.get(id) ?? centro(manoRef.current);
    return lugar(ev.asiento);
  };
  const origenJugada = (id: number): Origen | undefined =>
    animar && ev && (ev.tipo === "jugo" || ev.tipo === "levanto_pozo") && ev.jugada?.cards.includes(id)
      ? { desde: () => origenMesa(id) }
      : undefined;
  const origenPozo = (c: Card): Origen | undefined => {
    if (!animar || !ev) return undefined;
    if ((ev.tipo === "descarto" || ev.tipo === "tiempo") && ev.carta?.id === c.id) return { desde: () => origenMesa(c.id) };
    if ((ev.tipo === "jugo" || ev.tipo === "levanto_pozo") && ev.jugada?.kind === "sope_pata" && ev.jugada.cards[0] === c.id) {
      // La gemela toca la pata y sigue al pozo.
      const meld = ev.jugada.meld;
      return { desde: () => origenMesa(c.id), via: () => centro(document.querySelector(`[data-meld="${meld}"]`)) };
    }
    return undefined;
  };
  const origenMano = (c: Card): Origen | undefined => {
    if (!animar || !ev) return undefined;
    const mazo = () => centro(mazoRef.current);
    if (ev.tipo === "corte") {
      const k = e.tuMano.findIndex((x) => x.id === c.id);
      const j = reparto.indexOf(yo);
      return { desde: mazo, delay: PAUSA_CORTE + (k * reparto.length + j) * PASO_REPARTO };
    }
    if ((ev.tipo === "robo" || ev.tipo === "tiempo") && ev.asiento === yo) return { desde: mazo };
    return undefined;
  };

  const porId = new Map(e.tuMano.map((c) => [c.id, c]));
  // Se arma en el mismo render que llega el estado, para que las cartas nuevas se animen.
  const mano = [...orden.filter((id) => porId.has(id)), ...e.tuMano.map((c) => c.id).filter((id) => !orden.includes(id))]
    .map((id) => porId.get(id))
    .filter((c): c is Card => !!c);
  const elegidas = sel.map((id) => porId.get(id)).filter((c): c is Card => !!c);
  const segs = e.vence ? Math.max(0, Math.ceil((e.vence - ahora) / 1000)) : null;
  const actua = e.fase === "corte" ? e.corta : e.turno;
  const pasar = puedoJugar ? detectarJugada(mano) : null;
  const tapado = enFin && e.ganadorMano >= 0 && e.pozo;

  // Avisos para vos: cuando te toca, y el reloj en los últimos segundos.
  const claveTurno = `${e.mano}/${actua}/${e.fase === "corte"}`;
  const turnoVisto = useRef(recienArranca ? "" : claveTurno);
  useEffect(() => {
    if (turnoVisto.current === claveTurno) return;
    turnoVisto.current = claveTurno;
    if (actua === yo && !enFin) sonar("turno", e.fase === "corte" ? 300 : 500);
  }, [claveTurno, actua, yo, enFin, e.fase]);
  useEffect(() => {
    if (actua === yo && !enFin && segs !== null && segs > 0 && segs <= 10) sonar("tic");
  }, [segs, actua, yo, enFin]);

  const limpiar = () => {
    setSel([]);
    setPozoSel(false);
  };
  const enviar = (jugada: Play, conPozo: boolean) => {
    send(conPozo ? "levantar_pozo" : "jugar", { jugada });
    limpiar();
  };
  const sumarPozo = (cs: Card[], usar: boolean) => (usar && e.pozo ? [...cs, e.pozo] : cs);
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const bajar = () => {
    const j = detectarJugada(sumarPozo(elegidas, pozoSel));
    if (!j) return avisar("Con esas cartas no se arma una pata ni una escalera.");
    enviar(j, pozoSel);
  };
  const tirar = (id: number) => {
    send("descartar", { carta: id });
    limpiar();
  };
  const sopar = (m: Meld, cartas: Card[], usarPozo: boolean, lado: "izq" | "der") => {
    const todas = sumarPozo(cartas, usarPozo);
    if (todas.length === 0) return;
    if (m.kind === "pata") {
      if (todas.length !== 1) return avisar("En una pata se sopa de a una carta.");
      return enviar({ kind: "sope_pata", meld: m.id, cards: [todas[0].id] }, usarPozo);
    }
    const a = soparEscalera(m, todas, lado);
    if (!a) return avisar(`Esas cartas no van ${lado === "izq" ? "al principio" : "al final"} de esa escalera.`);
    enviar({ kind: "sope_escalera", meld: m.id, start: a.start, cards: a.cards.map((c) => c.id) }, usarPozo);
  };

  const clickMazo = (ev: MouseEvent) => {
    if (meTocaCortar) {
      const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
      send("cortar", { pos: (ev.clientX - r.left) / r.width });
    } else if (puedoRobar) {
      send("robar_mazo");
      limpiar();
    }
  };

  // Arrastrar: de la mano (para ordenar, sopar o tirar), del pozo, o un joker libre.
  const terminar = () => {
    arrastre.current = null;
    setSobre(null);
  };
  const empezarMano = (ev: DragEvent, id: number) => {
    const ids = sel.includes(id) ? sel : [id];
    arrastre.current = { de: "mano", ids, pozo: sel.includes(id) && pozoSel };
    ev.dataTransfer.setData("text/plain", "carta");
    ev.dataTransfer.effectAllowed = "move";
  };
  const permitir = (clave: string) => (ev: DragEvent) => {
    if (!arrastre.current) return;
    ev.preventDefault();
    if (sobre !== clave) setSobre(clave);
  };
  const soltarEnJugada = (m: Meld) => (ev: DragEvent) => {
    ev.preventDefault();
    const a = arrastre.current;
    terminar();
    if (!a) return;
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const lado = ev.clientX < r.left + r.width / 2 ? "izq" : "der";
    if (a.de === "joker") {
      if (a.meld !== m.id) return;
      if (!puedoJugar) return avisar("El joker se mueve en tu turno, después de robar.");
      const nuevo = moverJoker(m, a.id);
      if (!nuevo) return avisar("Ese joker está encerrado y no se mueve más.");
      return enviar({ kind: "sope_escalera", meld: m.id, start: nuevo.start, cards: nuevo.cards.map((c) => c.id) }, false);
    }
    if (a.de === "pozo") return puedoRobar ? sopar(m, [], true, lado) : undefined;
    const cartas = a.ids.map((id) => porId.get(id)).filter((c): c is Card => !!c);
    if (puedoJugar) return sopar(m, cartas, false, lado);
    if (puedoRobar && a.pozo) return sopar(m, cartas, true, lado);
    avisar(miTurno ? "Primero robá del mazo, o tocá la carta del pozo para usarla." : "Esperá tu turno.");
  };
  const soltarEnPozo = (ev: DragEvent) => {
    ev.preventDefault();
    const a = arrastre.current;
    terminar();
    if (!a || a.de !== "mano") return;
    if (!puedoJugar) return avisar(miTurno ? "Primero robá." : "Esperá tu turno.");
    if (a.ids.length !== 1 || a.pozo) return avisar("Al pozo se tira una sola carta.");
    tirar(a.ids[0]);
  };
  const sobreMano = (ev: DragEvent) => {
    if (arrastre.current?.de === "mano") ev.preventDefault();
  };
  const soltarEnMano = (destino: number | null) => (ev: DragEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    const a = arrastre.current;
    terminar();
    if (!a || a.de !== "mano") return;
    setOrden((prev) => {
      const mov = a.ids.filter((id) => prev.includes(id));
      const resto = prev.filter((id) => !mov.includes(id));
      const i = destino === null ? resto.length : resto.indexOf(destino);
      resto.splice(i < 0 ? resto.length : i, 0, ...mov);
      return resto;
    });
  };

  let indicacion = "";
  if (e.fase === "corte") indicacion = meTocaCortar ? "Te toca cortar: hacé clic en el mazo, donde quieras." : `Corta ${nombre(e.corta)}…`;
  else if (e.fase === "robar") indicacion = miTurno ? "Robá del mazo, o tocá la carta del pozo si la vas a usar en una jugada." : `Juega ${nombre(e.turno)}.`;
  else if (e.fase === "jugar") indicacion = miTurno ? "Bajá, arrastrá cartas a una jugada para sopar, y terminá tirando una al pozo." : `Juega ${nombre(e.turno)}.`;

  const jugada = (m: Meld) => (
    <div
      key={m.id}
      data-meld={m.id}
      className={`jugada ${m.kind}${sobre === `m${m.id}` ? " destino" : ""}`}
      onDragOver={permitir(`m${m.id}`)}
      onDragLeave={() => setSobre(null)}
      onDrop={soltarEnJugada(m)}
      title={m.kind === "pata" ? "Pata" : "Escalera: soltá a la izquierda o a la derecha según la punta"}
    >
      {m.cards.map((c, idx) => {
        const libre = jokerLibre(m, idx) && puedoJugar;
        return (
          <Entra key={c.id} origen={origenJugada(c.id)}>
            <Carta
              c={c}
              mini
              libre={libre}
              arrastrable={libre}
              onDragStart={libre ? (ev) => {
                arrastre.current = { de: "joker", meld: m.id, id: c.id };
                ev.dataTransfer.setData("text/plain", "joker");
              } : undefined}
              onDragEnd={terminar}
              titulo={libre ? "Joker libre: arrastralo a la otra punta" : undefined}
            />
          </Entra>
        );
      })}
    </div>
  );

  return (
    <div className="juego">
      <FondoPueblo />
      <header className="barra">
        <div>
          <b>Mesa {e.codigo}</b> · Mano {e.mano}
          {!conectado && <span className="alerta"> · reconectando…</span>}
        </div>
        <div className="indicacion" aria-live="polite">{indicacion}</div>
        <button type="button" onClick={() => setVerPlanilla((v) => !v)}>Planilla</button>
      </header>

      <div className="tapete-zona">
        <div className="tapete" />

        {e.jugadores.map((j, i) => {
          if (i === yo) return null;
          const ang = angulo((i - yo + n) % n, n);
          return (
            <div key={i} data-asiento={i} className={`asiento${actua === i ? " turno" : ""}${j.afuera ? " afuera" : ""}`} style={punto(ang, 42, 36)}>
              {burbujas[i] && <div className="burbuja">{burbujas[i]}</div>}
              <div className="asiento-nombre">{j.nombre}</div>
              <div className="asiento-datos">{j.puntos} pts · {j.cartas} cartas</div>
              <div className="abanico" aria-hidden="true">
                {Array.from({ length: Math.min(j.cartas, 10) }, (_, x) => <Dorso key={x} />)}
              </div>
              <div className="insignias">
                {e.reparte === i && <span>reparte</span>}
                {e.fase === "corte" && e.corta === i && <span>corta</span>}
                {!j.conectado && <span className="gris">desconectado</span>}
                {j.afuera && <span>afuera</span>}
              </div>
              {actua === i && segs !== null && <div className="reloj">{segs}</div>}
            </div>
          );
        })}

        {e.jugadores.map((_, i) => {
          const suyas = e.jugadas.filter((m) => m.owner === i);
          if (suyas.length === 0) return null;
          const ang = angulo((i - yo + n) % n, n);
          return (
            <div key={`j${i}`} className="jugadas-de" style={i === yo ? punto(ang, 0, 27) : punto(ang, 25, 21)}>
              {suyas.map(jugada)}
            </div>
          );
        })}

        <div className="centro">
          <div className="pila">
            {meTocaCortar ? (
              <div className="mazo-corte" ref={mazoRef} onClick={clickMazo} title="Hacé clic donde quieras cortar">
                {Array.from({ length: 16 }, (_, x) => <Dorso key={x} />)}
              </div>
            ) : (
              <div ref={mazoRef} className={`mazo${puedoRobar ? " listo" : ""}`} onClick={puedoRobar ? clickMazo : undefined} title={puedoRobar ? "Robar del mazo" : undefined}>
                {e.mazoCartas > 0 && !corte && <><Dorso /><Dorso /><Dorso /></>}
              </div>
            )}
            <span className="etiqueta">Mazo · {e.mazoCartas}</span>
          </div>
          <div className="pila">
            <div ref={pozoRef} className={`pozo${sobre === "pozo" ? " destino" : ""}`} onDragOver={permitir("pozo")} onDragLeave={() => setSobre(null)} onDrop={soltarEnPozo}>
              {tapado ? (
                <Tapada key={`t${e.pozo!.id}`} c={e.pozo!} animar={animar && ev?.tipo === "tapo"} origen={{ desde: () => origenMesa(e.pozo!.id) }} />
              ) : e.pozo ? (
                <Entra key={e.pozo.id} origen={origenPozo(e.pozo)}>
                  <Carta
                    c={e.pozo}
                    sel={pozoSel}
                    onClick={puedoRobar ? () => setPozoSel((v) => !v) : undefined}
                    arrastrable={puedoRobar}
                    onDragStart={(ev) => {
                      arrastre.current = { de: "pozo" };
                      ev.dataTransfer.setData("text/plain", "pozo");
                    }}
                    onDragEnd={terminar}
                    titulo={puedoRobar ? "Usar esta carta en una jugada" : undefined}
                  />
                </Entra>
              ) : (
                <div className="hueco">Pozo</div>
              )}
            </div>
            <span className="etiqueta">Pozo · {e.pozoCartas}</span>
          </div>
        </div>
      </div>

      <div className="mano-zona">
        <div className="yo">
          <div data-asiento={yo} className={`asiento yo-placa${actua === yo ? " turno" : ""}`}>
            {burbujas[yo] && <div className="burbuja">{burbujas[yo]}</div>}
            <div className="asiento-nombre">{nombre(yo)}</div>
            <div className="asiento-datos">{e.jugadores[yo]?.puntos ?? 0} pts{e.reparte === yo ? " · reparte" : ""}</div>
            {actua === yo && segs !== null && <div className="reloj">{segs}</div>}
          </div>
          <div className="ordenar">
            <button type="button" onClick={() => setOrden(ordenarPorPalo(mano).map((c) => c.id))}>Por palo</button>
            <button type="button" onClick={() => setOrden(ordenarPorNumero(mano).map((c) => c.id))}>Por número</button>
          </div>
        </div>

        <div className="mano" ref={manoRef} onDragOver={sobreMano} onDrop={soltarEnMano(null)}>
          {mano.map((c) => (
            <Entra key={c.id} id={c.id} origen={origenMano(c)}>
              <Carta
                c={c}
                sel={sel.includes(c.id)}
                onClick={() => toggle(c.id)}
                arrastrable
                onDragStart={(ev) => empezarMano(ev, c.id)}
                onDragEnd={terminar}
                onDragOver={sobreMano}
                onDrop={soltarEnMano(c.id)}
              />
            </Entra>
          ))}
        </div>

        <div className="acciones">
          {(puedoJugar || (puedoRobar && pozoSel)) && (
            <button type="button" className="main" disabled={elegidas.length === 0} onClick={bajar}>
              {pozoSel ? "Bajar con la del pozo" : "Bajar"}
            </button>
          )}
          {puedoJugar && (
            <button type="button" disabled={elegidas.length !== 1} onClick={() => tirar(elegidas[0].id)}>Tirar al pozo</button>
          )}
          {pasar && <button type="button" onClick={() => send("pasar_sin_tirar", { jugadas: [pasar] })}>Pasar sin tirar</button>}
          {(sel.length > 0 || pozoSel) && <button type="button" className="link" onClick={limpiar}>Soltar</button>}
          <div className="reacciones">
            {Object.entries(REACCIONES).map(([k, v]) => (
              <button type="button" key={k} onClick={() => send("reaccion", { tipo: k })}>{v}</button>
            ))}
          </div>
        </div>
      </div>

      <Vuelos vuelos={vuelos} quitar={(id) => setVuelos((v) => v.filter((x) => x.id !== id))} />
      {corte && <Corte key={corte.seq} en={corte.en} />}
      {corte?.exacto && <Banderines key={`b${corte.seq}`} />}
      <Cartel texto={cartel} />
      {verPlanilla && <Planilla e={e} cerrar={() => setVerPlanilla(false)} />}
      {enFin && verFin && <FinMano e={e} send={send} />}
    </div>
  );
}
