// Volumen de la música y de los efectos, guardado en este navegador.
import { useSyncExternalStore } from "react";

export interface Ajustes {
  musica: number; // 0..1
  efectos: number; // 0..1
  mudo: boolean;
}

export const CLAVE = "loba:sonido";
export const DEFECTO: Ajustes = { musica: 0.5, efectos: 0.8, mudo: false };

const limitar = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);

/** Lee lo guardado tolerando basura o claves viejas. */
export function parsear(txt: string | null): Ajustes {
  if (!txt) return { ...DEFECTO };
  try {
    const o = JSON.parse(txt) as Partial<Ajustes>;
    return {
      musica: limitar(o.musica, DEFECTO.musica),
      efectos: limitar(o.efectos, DEFECTO.efectos),
      mudo: typeof o.mudo === "boolean" ? o.mudo : DEFECTO.mudo,
    };
  } catch {
    return { ...DEFECTO };
  }
}

function leerGuardado(): Ajustes {
  try {
    return parsear(localStorage.getItem(CLAVE));
  } catch {
    return { ...DEFECTO };
  }
}

let actual: Ajustes = leerGuardado();
const oyentes = new Set<() => void>();

export const ajustes = () => actual;

export function cambiarAjustes(parcial: Partial<Ajustes>) {
  actual = parsear(JSON.stringify({ ...actual, ...parcial }));
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actual));
  } catch {
    // Sin almacenamiento: vale solo para esta visita.
  }
  oyentes.forEach((f) => f());
}

export function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export const useAjustes = () => useSyncExternalStore(suscribir, ajustes);
