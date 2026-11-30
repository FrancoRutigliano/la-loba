import type { Estado } from "../protocol/types";

/** La hoja donde se anotan los puntos, como en papel. */
export default function Planilla({ e, cerrar }: { e: Estado; cerrar: () => void }) {
  return (
    <aside className="planilla" aria-label="Planilla de puntos">
      <button type="button" className="cerrar" onClick={cerrar}>Cerrar</button>
      <h2>Planilla</h2>
      <table>
        <thead>
          <tr>
            <th>Mano</th>
            {e.jugadores.map((j, i) => <th key={i} className={j.afuera ? "afuera" : undefined}>{j.nombre}</th>)}
          </tr>
        </thead>
        <tbody>
          {e.planilla.map((fila, r) => (
            <tr key={r}>
              <td>{r + 1}</td>
              {fila.map((p, i) => <td key={i}>{p === 0 ? "—" : p}</td>)}
            </tr>
          ))}
          <tr className="total">
            <td>Total</td>
            {e.jugadores.map((j, i) => <td key={i} className={j.afuera ? "afuera" : undefined}>{j.puntos}</td>)}
          </tr>
        </tbody>
      </table>
      <p className="nota">Con 100 quedás afuera.</p>
    </aside>
  );
}
