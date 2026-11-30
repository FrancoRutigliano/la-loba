import { useEffect, useState } from "react";
import Portada from "./Portada";
import Mesa from "./mesa/Mesa";
import MesaPrueba from "./mesa/MesaPrueba";
import { guardar, leer, NAME_KEY } from "./mesa/useMesa";

function codigoDe(path: string): string | null {
  const m = path.match(/^\/mesa\/([^/]+)/);
  if (!m) return null;
  return m[1].toLowerCase() === "nueva" ? "nueva" : decodeURIComponent(m[1]).toUpperCase();
}

function PedirNombre({ onListo }: { onListo: () => void }) {
  const [nombre, setNombre] = useState("");
  return (
    <div className="below" style={{ paddingTop: 80 }}>
      <form className="board" onSubmit={(e) => { e.preventDefault(); if (nombre.trim()) { guardar(NAME_KEY, nombre.trim()); onListo(); } }}>
        <h2>¿Cómo te dicen?</h2>
        <div className="field">
          <label htmlFor="pedir-nombre">Tu nombre</label>
          <input id="pedir-nombre" type="text" maxLength={20} autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <button type="submit" className="main">Sentarme</button>
      </form>
    </div>
  );
}

export default function App() {
  const [path, setPath] = useState(location.pathname);
  const [, setNombreListo] = useState(0);
  useEffect(() => {
    const f = () => setPath(location.pathname);
    addEventListener("popstate", f);
    return () => removeEventListener("popstate", f);
  }, []);

  const codigo = codigoDe(path);
  if (!codigo) return <Portada />;
  const nombre = leer(NAME_KEY);
  if (!nombre && !leer(`loba:token:${codigo}`)) return <PedirNombre onListo={() => setNombreListo((n) => n + 1)} />;
  // ?prueba abre la mesa de depuración del Hito 2.
  const Vista = location.search.includes("prueba") ? MesaPrueba : Mesa;
  return <Vista key={codigo === "nueva" ? "nueva" : codigo} codigo={codigo} nombre={nombre} />;
}
