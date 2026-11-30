import { useEffect, useRef } from "react";
import { drawVillage } from "../scene/village";

/** El pueblo de noche, dibujado a mano, de fondo detrás de la mesa. */
export function FondoPueblo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dibujar = () => {
      const r = c.getBoundingClientRect();
      if (r.width === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      drawVillage(c, r.width, r.height, dpr, false);
    };
    dibujar();
    let t = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(dibujar, 150);
    });
    ro.observe(c);
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, []);
  return <canvas ref={ref} className="fondo-pueblo" aria-hidden="true" />;
}
