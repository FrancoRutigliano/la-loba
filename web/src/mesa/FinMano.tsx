import { motion } from "motion/react";
import { useEffect } from "react";
import { sonar } from "../sonido/efectos";
import type { Estado } from "../protocol/types";
import { ir } from "../nav";
import { Carta } from "./Carta";

/** Al tapar: qué le quedó a cada uno y cuánto sumó. Al terminar: el ganador. */
export default function FinMano({ e, send }: { e: Estado; send: (type: string, data?: unknown) => void }) {
  const nombre = (i: number) => e.jugadores[i]?.nombre ?? "?";
  const fila = e.planilla[e.planilla.length - 1] ?? [];
  const final = e.fase === "fin_partida";
  const alguienSale = e.jugadores.some((j, i) => j.afuera && j.puntos - (fila[i] ?? 0) < 100);

  useEffect(() => {
    if (final) sonar("ganador");
    else if (alguienSale) sonar("afuera", 400);
    // Solo al aparecer el cartel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
            <span className="nombre">
              {j.nombre}
              {j.afuera && (j.puntos - (fila[i] ?? 0) < 100 ? (
                // Quedó afuera en esta mano: el sello cae como un golpe.
                <motion.span className="sello" initial={{ scale: 2.6, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 0.5, type: "spring", stiffness: 300, damping: 14 }}>
                  AFUERA
                </motion.span>
              ) : (
                <span className="sello" style={{ rotate: "-12deg", opacity: 0.6 }}>AFUERA</span>
              ))}
            </span>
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
