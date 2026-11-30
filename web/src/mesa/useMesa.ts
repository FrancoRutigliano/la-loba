import { useCallback, useEffect, useRef, useState } from "react";
import type { Bienvenida, Envelope, ErrorMsg, Estado, ReaccionEnviada } from "../protocol/types";

const tokenKey = (codigo: string) => `loba:token:${codigo}`;
export const NAME_KEY = "loba:nombre";

export function leer(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function guardar(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sin almacenamiento: se juega igual, sin reconexión automática */
  }
}

export interface Mesa {
  estado: Estado | null;
  conectado: boolean;
  error: string | null;
  reaccion: ReaccionEnviada | null;
  send: (type: string, data?: unknown) => void;
}

/**
 * Conecta con la mesa `codigo`, o crea una nueva si codigo es "nueva".
 * Guarda el token del asiento para volver al mismo lugar si se corta.
 */
export function useMesa(codigo: string, nombre: string): Mesa {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [conectado, setConectado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reaccion, setReaccion] = useState<ReaccionEnviada | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const codigoActual = useRef(codigo);

  useEffect(() => {
    let cerrado = false;
    let reintento = 0;

    const conectar = () => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const sock = new WebSocket(`${proto}://${location.host}/ws`);
      ws.current = sock;

      sock.onopen = () => {
        setConectado(true);
        reintento = 0;
        const cod = codigoActual.current;
        if (cod === "nueva") {
          sock.send(JSON.stringify({ type: "crear_mesa", data: { nombre } }));
        } else {
          sock.send(JSON.stringify({ type: "unirse", data: { codigo: cod, nombre, token: leer(tokenKey(cod)) } }));
        }
      };
      sock.onmessage = (ev) => {
        const env = JSON.parse(ev.data) as Envelope;
        switch (env.type) {
          case "bienvenida": {
            const b = env.data as Bienvenida;
            guardar(tokenKey(b.codigo), b.token);
            codigoActual.current = b.codigo;
            if (!location.pathname.endsWith(b.codigo)) history.replaceState(null, "", `/mesa/${b.codigo}`);
            break;
          }
          case "estado":
            setEstado(env.data as Estado);
            break;
          case "error":
            setError((env.data as ErrorMsg).message);
            break;
          case "reaccion":
            setReaccion({ ...(env.data as ReaccionEnviada) });
            break;
        }
      };
      sock.onclose = () => {
        setConectado(false);
        if (cerrado) return;
        reintento = Math.min(reintento + 1, 5);
        setTimeout(conectar, 500 * reintento);
      };
    };

    conectar();
    return () => {
      cerrado = true;
      ws.current?.close();
    };
  }, [nombre]);

  const send = useCallback((type: string, data?: unknown) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type, data }));
    }
  }, []);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(t);
  }, [error]);

  return { estado, conectado, error, reaccion, send };
}
