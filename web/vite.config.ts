import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, Vite sirve la web en :5173 y le pasa al servidor de Go (:8080)
// el healthcheck y los WebSockets de las mesas.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/healthz": "http://localhost:8080",
      "/ws": { target: "ws://localhost:8080", ws: true },
    },
  },
});
