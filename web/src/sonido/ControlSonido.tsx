import { useEffect, useRef, useState } from "react";
import { cambiarAjustes, useAjustes } from "./ajustes";
import { sonar } from "./efectos";
import "./sonido.css";

/** El parlantito de la esquina: silenciar, y volumen de música y efectos. */
export default function ControlSonido() {
  const a = useAjustes();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const callado = a.mudo || (a.musica === 0 && a.efectos === 0);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (ev: PointerEvent) => {
      if (!caja.current?.contains(ev.target as Node)) setAbierto(false);
    };
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && setAbierto(false);
    addEventListener("pointerdown", fuera);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener("pointerdown", fuera);
      removeEventListener("keydown", esc);
    };
  }, [abierto]);

  return (
    <div className="control-sonido" ref={caja}>
      <button
        type="button"
        className="parlante"
        aria-label={callado ? "Sonido apagado: abrir controles de sonido" : "Abrir controles de sonido"}
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M5 12.5 L11 12 L18 5.5 L18.5 26.5 L11 20.5 L5.5 20 Z" />
          {callado ? (
            <path className="onda" d="M22 12 L29 20 M29 12 L22 20" />
          ) : (
            <>
              <path className="onda" d="M22 11.5 Q25 16 22 20.5" />
              <path className="onda" d="M25.5 8 Q31 16 25.5 24" />
            </>
          )}
        </svg>
      </button>
      {abierto && (
        <div className="sonido-panel" role="group" aria-label="Sonido">
          <label>
            <span>Música</span>
            <input type="range" min={0} max={1} step={0.05} value={a.musica} disabled={a.mudo} onChange={(e) => cambiarAjustes({ musica: Number(e.target.value) })} />
          </label>
          <label>
            <span>Efectos</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={a.efectos}
              disabled={a.mudo}
              onChange={(e) => cambiarAjustes({ efectos: Number(e.target.value) })}
              onPointerUp={() => sonar("tirar")}
            />
          </label>
          <label className="mudo">
            <input type="checkbox" checked={a.mudo} onChange={(e) => cambiarAjustes({ mudo: e.target.checked })} />
            <span>Silenciar todo</span>
          </label>
        </div>
      )}
    </div>
  );
}
