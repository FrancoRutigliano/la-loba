import { MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import Juego from "./Juego";
import Lobby from "./Lobby";
import { useMesa } from "./useMesa";
import "./juego.css";

export default function Mesa({ codigo, nombre }: { codigo: string; nombre: string }) {
  const { estado: e, conectado, error, reaccion, send } = useMesa(codigo, nombre);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  if (!e) {
    return (
      <div className="lobby">
        <p className="cargando">{error ?? (conectado ? "Buscando la mesa…" : "Conectando…")}</p>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {e.empezada ? <Juego e={e} send={send} reaccion={reaccion} avisar={setAviso} conectado={conectado} /> : <Lobby e={e} send={send} />}
      {(error || aviso) && <div className="toast" role="status">{error ?? aviso}</div>}
    </MotionConfig>
  );
}
