/** Cambia de página sin recargar (la app escucha popstate). */
export function ir(path: string) {
  history.pushState(null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
}
