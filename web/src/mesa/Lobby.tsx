import { useState } from "react";
import type { Estado } from "../protocol/types";
import { ir } from "../nav";

/** Sala de espera: el link para invitar y quiénes ya se sentaron. */
export default function Lobby({ e, send }: { e: Estado; send: (type: string, data?: unknown) => void }) {
  const link = `${location.origin}/mesa/${e.codigo}`;
  const [copiado, setCopiado] = useState(false);
  const soyAnfitrion = e.asiento === e.anfitrion;

  const copiar = () => {
    navigator.clipboard?.writeText(link).then(() => setCopiado(true), () => setCopiado(false));
  };

  return (
    <div className="lobby">
      <section className="board" aria-labelledby="lobby-h">
        <h2 id="lobby-h">Mesa {e.codigo}</h2>
        <div className="field">
          <label>Pasales este link</label>
          <div className="link-mesa">
            <code>{link}</code>
            <button type="button" onClick={copiar}>{copiado ? "¡Copiado!" : "Copiar"}</button>
          </div>
        </div>
        <ul>
          {e.jugadores.map((j, i) => (
            <li key={i}>
              {j.nombre}
              {i === e.anfitrion && <small> · armó la mesa</small>}
              {i === e.asiento && <small> · vos</small>}
            </li>
          ))}
        </ul>
        {soyAnfitrion ? (
          <button type="button" className="main" disabled={e.jugadores.length < 2} onClick={() => send("arrancar")}>
            {e.jugadores.length < 2 ? "Esperando a otro jugador…" : `Arrancar con ${e.jugadores.length}`}
          </button>
        ) : (
          <p>Esperando que {e.jugadores[e.anfitrion]?.nombre} arranque…</p>
        )}
        <p className="how">
          <button type="button" className="link" onClick={() => ir("/")}>Volver al inicio</button>
        </p>
      </section>
    </div>
  );
}
