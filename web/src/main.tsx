import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { desbloquear } from "./sonido/motor";
import "./styles.css";

// El sonido arranca con el primer clic: así lo exigen los navegadores.
desbloquear();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
