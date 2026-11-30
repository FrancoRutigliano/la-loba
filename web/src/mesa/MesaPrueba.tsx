import { useEffect, useMemo, useState } from "react";
import type { Card, Meld, Play } from "../protocol/game";
import { armarEscalera, esRoja, etiqueta, soparEscalera } from "./escalera";
import { useMesa } from "./useMesa";
import "./mesa.css";

// Mesa de prueba del Hito 2: funcional y sin arte. La mesa linda llega en el Hito 3.

const REACCIONES: Record<string, string> = {
  uh: "¡Uh!", suerte: "¡Qué suerte!", dale: "¡Dale que va!", cerre: "¡Te cerré!", mate: "🧉 Mate", aullido: "🐺 Auuu",
};

function Carta({ c, sel, onClick }: { c: Card; sel?: number; onClick?: () => void }) {
  return (
    <button type="button" className={`carta${esRoja(c) ? " roja" : ""}${sel ? " sel" : ""}`} onClick={onClick} disabled={!onClick}>
      {etiqueta(c)}
      {sel ? <small>{sel}</small> : null}
    </button>
  );
}

export default function MesaPrueba({ codigo, nombre }: { codigo: string; nombre: string }) {
  const { estado: e, conectado, error, reaccion, send } = useMesa(codigo, nombre);
  const [sel, setSel] = useState<number[]>([]);
  const [meldSel, setMeldSel] = useState<number | null>(null);
  const [corte, setCorte] = useState(0.5);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!reaccion || !e) return;
    setAviso(`${e.jugadores[reaccion.asiento]?.nombre}: ${REACCIONES[reaccion.tipo]}`);
  }, [reaccion]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2500);
    return () => clearTimeout(t);
  }, [aviso]);
  // Si la carta elegida ya no está en la mano, se des-selecciona.
  useEffect(() => {
    if (e) setSel((s) => s.filter((id) => e.tuMano.some((c) => c.id === id)));
  }, [e]);

  const mano = e?.tuMano ?? [];
  const elegidas = useMemo(() => sel.map((id) => mano.find((c) => c.id === id)!).filter(Boolean), [sel, mano]);
  const meld = e?.jugadas.find((m) => m.id === meldSel) ?? null;

  if (!e) return <main className="mesa-prueba"><p>{conectado ? "Buscando la mesa…" : "Conectando…"}</p>{error && <p className="err">{error}</p>}</main>;

  const yo = e.asiento;
  const miTurno = e.turno === yo;
  const segs = e.vence ? Math.max(0, Math.ceil((e.vence - ahora) / 1000)) : null;
  const link = `${location.origin}/mesa/${e.codigo}`;

  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const limpiar = () => { setSel([]); setMeldSel(null); };
  const jugar = (tipo: "jugar" | "levantar_pozo", jugada: Play) => { send(tipo, { jugada }); limpiar(); };
  const falla = (msg: string) => setAviso(msg);

  const conPozo = (cards: Card[]) => (e.pozo ? [...cards, e.pozo] : cards);
  const bajarPata = (pozo: boolean) => {
    const cards = pozo ? conPozo(elegidas) : elegidas;
    jugar(pozo ? "levantar_pozo" : "jugar", { kind: "pata", cards: cards.map((c) => c.id) });
  };
  const bajarEscalera = (pozo: boolean) => {
    const a = armarEscalera(pozo ? conPozo(elegidas) : elegidas);
    if (!a) return falla("Con esas cartas no se arma una escalera.");
    jugar(pozo ? "levantar_pozo" : "jugar", { kind: "escalera", start: a.start, cards: a.cards.map((c) => c.id) });
  };
  const sopar = (lado: "izq" | "der", pozo: boolean) => {
    if (!meld) return falla("Elegí una jugada de la mesa.");
    const nuevas = pozo ? conPozo(elegidas) : elegidas;
    if (meld.kind === "pata") {
      if (nuevas.length !== 1) return falla("En una pata se sopa de a una carta.");
      return jugar(pozo ? "levantar_pozo" : "jugar", { kind: "sope_pata", meld: meld.id, cards: [nuevas[0].id] });
    }
    const a = soparEscalera(meld, nuevas, lado);
    if (!a) return falla("Esas cartas no van en esa punta.");
    jugar(pozo ? "levantar_pozo" : "jugar", { kind: "sope_escalera", meld: meld.id, start: a.start, cards: a.cards.map((c) => c.id) });
  };
  const pasar = () => {
    const a = armarEscalera(mano);
    const jugada: Play = mano.length === 3 && !a ? { kind: "pata", cards: mano.map((c) => c.id) } : { kind: "escalera", start: a?.start ?? 0, cards: (a?.cards ?? mano).map((c) => c.id) };
    send("pasar_sin_tirar", { jugadas: [jugada] });
  };

  const nombreDe = (i: number) => e.jugadores[i]?.nombre ?? "?";

  return (
    <main className="mesa-prueba">
      <header>
        <h1>Mesa {e.codigo}</h1>
        <span className={conectado ? "ok" : "err"}>{conectado ? "conectado" : "reconectando…"}</span>
      </header>

      {!e.empezada ? (
        <section>
          <p>Pasales este link: <code>{link}</code> <button type="button" onClick={() => navigator.clipboard?.writeText(link).catch(() => {})}>Copiar</button></p>
          <ul>{e.jugadores.map((j, i) => <li key={i}>{j.nombre}{i === e.anfitrion ? " (creó la mesa)" : ""}{i === yo ? " · vos" : ""}</li>)}</ul>
          {yo === e.anfitrion ? <button type="button" onClick={() => send("arrancar")} disabled={e.jugadores.length < 2}>Arrancar</button> : <p>Esperando que {nombreDe(e.anfitrion)} arranque…</p>}
        </section>
      ) : (
        <>
          <section className="info">
            <b>Mano {e.mano}</b> · fase <b>{e.fase}</b> ·{" "}
            {e.fase === "corte" ? <>corta <b>{nombreDe(e.corta)}</b></> : <>turno de <b>{nombreDe(e.turno)}</b></>}
            {segs !== null && <> · ⏱ {segs}s</>} · reparte {nombreDe(e.reparte)}
            {e.ultimoCorte?.exact && <> · ¡{nombreDe(e.ultimoCorte.player)} cortó justo! −30</>}
          </section>

          <section className="jugadores">
            {e.jugadores.map((j, i) => (
              <div key={i} className={`jug${i === e.turno ? " turno" : ""}${j.afuera ? " afuera" : ""}`}>
                <b>{j.nombre}{i === yo ? " (vos)" : ""}</b> · {j.cartas} cartas · {j.puntos} pts
                {!j.conectado && " · desconectado"}{j.afuera && " · afuera"}
              </div>
            ))}
          </section>

          <section className="centro">
            <div>Mazo: {e.mazoCartas}</div>
            <div>Pozo ({e.pozoCartas}): {e.pozo ? <Carta c={e.pozo} /> : "—"}</div>
          </section>

          <section>
            <h2>Jugadas en la mesa</h2>
            {e.jugadas.length === 0 && <p>Nada bajado todavía.</p>}
            {e.jugadas.map((m: Meld) => (
              <div key={m.id} className={`meld${m.id === meldSel ? " sel" : ""}`} onClick={() => setMeldSel(m.id === meldSel ? null : m.id)}>
                <span>#{m.id} {m.kind} de {nombreDe(m.owner)}</span>
                {m.cards.map((c) => <Carta key={c.id} c={c} />)}
              </div>
            ))}
          </section>

          <section>
            <h2>Tu mano ({mano.length})</h2>
            <div className="mano">{mano.map((c) => <Carta key={c.id} c={c} sel={sel.indexOf(c.id) + 1} onClick={() => toggle(c.id)} />)}</div>
            <div className="acciones">
              {e.fase === "corte" && e.corta === yo && (
                <>
                  <input type="range" min={0} max={1} step={0.01} value={corte} onChange={(ev) => setCorte(+ev.target.value)} aria-label="Dónde cortar" />
                  <button type="button" onClick={() => send("cortar", { pos: corte })}>Cortar</button>
                </>
              )}
              {miTurno && e.fase === "robar" && (
                <>
                  <button type="button" onClick={() => send("robar_mazo")}>Robar del mazo</button>
                  <button type="button" onClick={() => bajarPata(true)}>Levantar pozo + pata</button>
                  <button type="button" onClick={() => bajarEscalera(true)}>Levantar pozo + escalera</button>
                  <button type="button" onClick={() => sopar("izq", true)}>Levantar pozo + sopar ←</button>
                  <button type="button" onClick={() => sopar("der", true)}>Levantar pozo + sopar →</button>
                </>
              )}
              {miTurno && e.fase === "jugar" && (
                <>
                  <button type="button" onClick={() => bajarPata(false)}>Bajar pata</button>
                  <button type="button" onClick={() => bajarEscalera(false)}>Bajar escalera</button>
                  <button type="button" onClick={() => sopar("izq", false)}>Sopar ←</button>
                  <button type="button" onClick={() => sopar("der", false)}>Sopar →</button>
                  <button type="button" onClick={() => (elegidas.length === 1 ? (send("descartar", { carta: elegidas[0].id }), limpiar()) : falla("Elegí una sola carta para tirar."))}>Tirar al pozo</button>
                  <button type="button" onClick={pasar}>Pasar sin tirar</button>
                </>
              )}
              {e.fase === "fin_mano" && <button type="button" onClick={() => send("siguiente_mano")}>Siguiente mano</button>}
              {e.fase === "fin_partida" && <button type="button" onClick={() => send("revancha")}>Revancha</button>}
              {sel.length > 0 && <button type="button" onClick={limpiar}>Limpiar selección</button>}
            </div>
          </section>

          {(e.fase === "fin_mano" || e.fase === "fin_partida") && (
            <section className="fin">
              <h2>{e.fase === "fin_partida" ? `¡Ganó ${nombreDe(e.ganador)}!` : e.ganadorMano >= 0 ? `${nombreDe(e.ganadorMano)} tapó el pozo` : "Mano anulada"}</h2>
              {e.manosFinales?.map((m, i) => <div key={i}>{nombreDe(i)}: {m.map((c) => <Carta key={c.id} c={c} />)}</div>)}
            </section>
          )}

          <section>
            <h2>Planilla</h2>
            <table>
              <thead><tr><th>Mano</th>{e.jugadores.map((j, i) => <th key={i}>{j.nombre}</th>)}</tr></thead>
              <tbody>
                {e.planilla.map((fila, r) => <tr key={r}><td>{r + 1}</td>{fila.map((p, i) => <td key={i}>{p}</td>)}</tr>)}
                <tr className="total"><td>Total</td>{e.jugadores.map((j, i) => <td key={i}>{j.puntos}</td>)}</tr>
              </tbody>
            </table>
          </section>
        </>
      )}

      <section className="reacciones">
        {Object.entries(REACCIONES).map(([k, v]) => <button type="button" key={k} onClick={() => send("reaccion", { tipo: k })}>{v}</button>)}
      </section>

      {(error || aviso) && <div className="toast" role="status">{error ?? aviso}</div>}
    </main>
  );
}
