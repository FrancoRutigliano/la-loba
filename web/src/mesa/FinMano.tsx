import type { Estado } from "../protocol/types";
import { ir } from "../nav";
import { Carta } from "./Carta";

/** Al tapar: qué le quedó a cada uno y cuánto sumó. Al terminar: el ganador. */
export default function FinMano({ e, send }: { e: Estado; send: (type: string, data?: unknown) => void }) {
  const nombre = (i: number) => e.jugadores[i]?.nombre ?? "?";
  const fila = e.planilla[e.planilla.length - 1] ?? [];
  const final = e.fase === "fin_partida";
  const titulo = final
    ? `¡Ganó ${nombre(e.ganador)}!`
    : e.ganadorMano >= 0
      ? `${nombre(e.ganadorMano)} tapó el pozo`
      : "Se acabaron las cartas: mano anulada";

  return (
    <div className="fin" role="dialog" aria-modal="true" aria-labelledby="fin-titulo">
      <section className="board">
        <h2 id="fin-titulo">{titulo}</h2>
        {e.jugadores.map((j, i) => (
          <div key={i} className={`fin-fila${i === e.ganadorMano || i === e.ganador ? " gano" : ""}`}>
            <span className="nombre">{j.nombre}{j.afuera ? " (afuera)" : ""}</span>
            <span className="cartas">{(e.manosFinales?.[i] ?? []).map((c) => <Carta key={c.id} c={c} mini />)}</span>
            <span className="pts">{fila[i] > 0 ? `+${fila[i]}` : fila[i] < 0 ? fila[i] : "0"}<small> · {j.puntos}</small></span>
          </div>
        ))}
        <div className="row">
          {final ? (
            <>
              <button type="button" className="main" onClick={() => send("revancha")}>Revancha</button>
              <button type="button" onClick={() => ir("/")}>Volver al inicio</button>
            </>
          ) : (
            <button type="button" className="main" onClick={() => send("siguiente_mano")}>Siguiente mano</button>
          )}
        </div>
      </section>
    </div>
  );
}
