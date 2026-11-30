import { useEffect, useRef, useState } from "react";
import { drawLights, drawVillage, type SceneLights } from "./scene/village";
import { guardar, leer, NAME_KEY } from "./mesa/useMesa";
import { ir } from "./nav";

export default function Portada() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(() => leer(NAME_KEY));
  const [code, setCode] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const scene = sceneRef.current!, base = baseRef.current!, fx = fxRef.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1, raf = 0;
    let lights: SceneLights | null = null;

    const redraw = () => {
      const r = scene.getBoundingClientRect();
      W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const c of [base, fx]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      lights = drawVillage(base, W, H, dpr);
      if (still) drawLights(fx, lights, W, H, dpr, 0, true);
    };
    const frame = (t: number) => {
      if (lights) drawLights(fx, lights, W, H, dpr, t / 1000, false);
      raf = requestAnimationFrame(frame);
    };

    redraw();
    if (!still) raf = requestAnimationFrame(frame);
    document.fonts?.ready.then(redraw);

    let resizeTimer = 0;
    const ro = new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = window.setTimeout(redraw, 150); });
    ro.observe(scene);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(resizeTimer); };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const crear = () => {
    if (!name.trim()) return setToast("Primero poné tu nombre.");
    guardar(NAME_KEY, name.trim());
    ir("/mesa/nueva");
  };
  const sentarme = () => {
    if (!code.trim()) return setToast("Escribí el código que te pasaron.");
    if (name.trim()) guardar(NAME_KEY, name.trim());
    ir(`/mesa/${encodeURIComponent(code.trim().toUpperCase())}`);
  };

  return (
    <>
      <div
        className="scene"
        ref={sceneRef}
        role="img"
        aria-label="Un pueblo de noche: casas bajas, la iglesia, banderines, un farol encendido y una mesa con cartas y un mate. Arriba de un cerro, una loba le aúlla a la luna."
      >
        <canvas ref={baseRef} />
        <canvas ref={fxRef} />
        <div className="sign">
          <h1>La Loba</h1>
          <p className="tagline">El juego de cartas del pueblo, ahora en línea.</p>
        </div>
      </div>

      <div className="below">
        <section className="board" aria-labelledby="board-h">
          <h2 id="board-h">Armá la mesa</h2>
          <div className="field">
            <label htmlFor="name">Tu nombre</label>
            <input id="name" type="text" placeholder="¿Cómo te dicen?" maxLength={20} autoComplete="nickname"
              value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <button type="button" className="main" onClick={crear}>Crear mesa nueva</button>
          <div className="or">o</div>
          <div className="row">
            <div className="field">
              <label htmlFor="code">Código de mesa</label>
              <input id="code" type="text" placeholder="Ej: LUNA-42" maxLength={10} autoCapitalize="characters"
                value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <button type="button" onClick={sentarme}>Sentarme</button>
          </div>
          <p className="how">
            <button type="button" className="link" onClick={() => setToast("El reglamento está en camino.")}>¿Cómo se juega?</button>
          </p>
        </section>
        <footer>Hecho a mano · versión 0.3</footer>
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
