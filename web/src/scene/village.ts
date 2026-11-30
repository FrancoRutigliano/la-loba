import rough from "roughjs";

// Escena del pueblo de noche, dibujada "a mano" con rough.js.
// drawVillage pinta lo fijo (se redibuja solo al cambiar el tamaño);
// drawLights pinta lo que se mueve (estrellas, farol, halo de la luna).

type RoughCanvas = ReturnType<typeof rough.canvas>;
type Options = NonNullable<Parameters<RoughCanvas["rectangle"]>[4]>;
type Point = [number, number];

export interface Star { x: number; y: number; s: number; p: number; k: number }
export interface Light { x: number; y: number; r: number }
export interface SceneLights { stars: Star[]; lamp: Light; moon: Light }

const INK = "#1b1424";

export function drawVillage(canvas: HTMLCanvasElement, W: number, H: number, dpr: number, conMesa = true): SceneLights {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const rc = rough.canvas(canvas);
  const L = Math.min(W, H);
  let seed = 20;
  const opt = (o: Options): Options => ({ roughness: 1.4, bowing: 1.3, stroke: INK, strokeWidth: 1.6, seed: 17, ...o });
  const next = () => seed++;
  const gy = H * 0.74; // línea de la vereda

  // Cielo
  const sky = ctx.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, "#121a33");
  sky.addColorStop(0.45, "#2a3766");
  sky.addColorStop(0.8, "#6f5a85");
  sky.addColorStop(1, "#c9876a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, gy + 2);

  // Luna
  const moon: Light = { x: W * 0.88, y: H * 0.19, r: L * 0.075 };
  rc.circle(moon.x, moon.y, moon.r * 2, opt({ fill: "#f3e6b5", fillStyle: "solid", stroke: "#e9d89a", roughness: 1.1 }));
  rc.circle(moon.x - moon.r * 0.3, moon.y + moon.r * 0.2, moon.r * 0.5, opt({ fill: "#e4d197", fillStyle: "solid", stroke: "none", seed: 3 }));
  rc.circle(moon.x + moon.r * 0.35, moon.y - moon.r * 0.3, moon.r * 0.3, opt({ fill: "#e4d197", fillStyle: "solid", stroke: "none", seed: 4 }));

  // Lomas del fondo y cerro de la loba
  rc.path(`M -20 ${H * 0.7} Q ${W * 0.2} ${H * 0.58} ${W * 0.45} ${H * 0.68} L ${W * 0.45} ${gy + 4} L -20 ${gy + 4} Z`,
    opt({ fill: "#33406b", fillStyle: "solid", stroke: "#2a3560", seed: 5 }));
  rc.path(`M ${W * 0.5} ${H * 0.7} Q ${W * 0.78} ${H * 0.4} ${W * 1.05} ${H * 0.52} L ${W * 1.05} ${gy + 4} L ${W * 0.5} ${gy + 4} Z`,
    opt({ fill: "#1f2846", fillStyle: "solid", stroke: "#18203b", seed: 6 }));

  // La loba, aullándole a la luna
  const s = H * 0.17;
  ctx.save();
  ctx.translate(W * 0.7775 + s / 2, H * 0.497 - s);
  ctx.scale(-s / 100, s / 100);
  const wolf = opt({ fill: "#10162a", fillStyle: "solid", stroke: "#0b0f1e", strokeWidth: 2.4, roughness: 1.6, seed: 9 });
  rc.path("M40 100 L42 72 Q39 52 44 40 L37 24 L29 9 L36 11 L41 16 L43 7 L47 16 L50 9 L51 20 Q58 31 61 44 Q71 58 74 76 Q78 94 70 100 Z", wolf);
  rc.path("M70 94 Q90 98 97 84 Q93 93 78 90 Z", wolf);
  ctx.restore();

  const wall = (x: number, y: number, w: number, h: number, c: string, c2: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
    rc.rectangle(x, y, w, h, opt({ fill: c2, fillStyle: "hachure", hachureGap: 6, hachureAngle: -50, fillWeight: 1, seed: next() }));
  };
  const win = (x: number, y: number, w: number, h: number) => {
    rc.rectangle(x, y, w, h, opt({ fill: "#ffd47a", fillStyle: "solid", seed: next() }));
    rc.line(x + w / 2, y, x + w / 2, y + h, opt({ strokeWidth: 1.2, seed: next() }));
  };
  const door = (x: number, y: number, w: number, h: number) =>
    rc.rectangle(x, y, w, h, opt({ fill: "#4a2e22", fillStyle: "solid", seed: next() }));

  // Iglesia
  const cx = W * 0.21, cw = W * 0.13, ch = H * 0.24;
  wall(cx, gy - ch, cw, ch, "#e3c7a0", "#c4a57c");
  rc.polygon([[cx - 6, gy - ch], [cx + cw / 2, gy - ch - H * 0.08], [cx + cw + 6, gy - ch]], opt({ fill: "#9c4535", fillStyle: "solid", seed: next() }));
  const tx = W * 0.245, tw = Math.max(W * 0.06, 28), th = H * 0.4;
  wall(tx, gy - th, tw, th, "#ead3b0", "#c9ab84");
  rc.polygon([[tx - 4, gy - th], [tx + tw / 2, gy - th - H * 0.07], [tx + tw + 4, gy - th]], opt({ fill: "#8a3c30", fillStyle: "solid", seed: next() }));
  rc.rectangle(tx + tw * 0.3, gy - th + H * 0.04, tw * 0.4, H * 0.05, opt({ fill: "#2a1f2e", fillStyle: "solid", seed: next() }));
  const crossY = gy - th - H * 0.07;
  rc.line(tx + tw / 2, crossY, tx + tw / 2, crossY - H * 0.05, opt({ strokeWidth: 2.2, seed: next() }));
  rc.line(tx + tw / 2 - L * 0.015, crossY - H * 0.035, tx + tw / 2 + L * 0.015, crossY - H * 0.035, opt({ strokeWidth: 2.2, seed: next() }));
  door(cx + cw * 0.62, gy - H * 0.11, cw * 0.2, H * 0.11);

  // Casas
  const houses = [
    { x: -0.02, w: 0.12, h: 0.17, tile: false, c: "#c98a57", c2: "#a86d45" },
    { x: 0.1, w: 0.1, h: 0.21, tile: true, c: "#d7a26f", c2: "#b5834f" },
    { x: 0.34, w: 0.11, h: 0.15, tile: false, c: "#cf9a68", c2: "#ab7a4b" },
    { x: 0.45, w: 0.09, h: 0.19, tile: true, c: "#c08552", c2: "#9d6a3f" },
    { x: 0.54, w: 0.11, h: 0.14, tile: false, c: "#b77d5c", c2: "#946147" },
  ];
  for (const hs of houses) {
    const x = W * hs.x, w = W * hs.w, h = H * hs.h, y = gy - h;
    wall(x, y, w, h, hs.c, hs.c2);
    if (hs.tile) {
      rc.polygon([[x - 5, y], [x + w / 2, y - H * 0.07], [x + w + 5, y]], opt({ fill: "#a64a3a", fillStyle: "cross-hatch", hachureGap: 5, seed: next() }));
    } else {
      rc.rectangle(x - 3, y - H * 0.018, w + 6, H * 0.022, opt({ fill: hs.c2, fillStyle: "solid", seed: next() }));
    }
    const ww = Math.max(W * 0.018, 9), wh = H * 0.05;
    win(x + w * 0.16, y + h * 0.3, ww, wh);
    if (w > W * 0.095) win(x + w - w * 0.16 - ww, y + h * 0.3, ww, wh);
    door(x + w / 2 - W * 0.012, gy - H * 0.095, Math.max(W * 0.024, 12), H * 0.095);
  }

  // Vereda y calle
  ctx.fillStyle = "#2d2638";
  ctx.fillRect(0, gy, W, H - gy);
  rc.rectangle(-10, gy, W + 20, H * 0.045, opt({ fill: "#4a3f4f", fillStyle: "solid", seed: next() }));
  for (let x = 0; x < W; x += Math.max(W * 0.06, 30)) {
    rc.line(x, gy + 2, x - 6, gy + H * 0.045, opt({ stroke: "#3a3040", strokeWidth: 1.2, seed: next() }));
  }

  // Banderines
  const b0: Point = [W * 0.085, H * 0.47], b1: Point = [W * 0.64, H * 0.5], bc: Point = [W * 0.36, H * 0.58];
  rc.path(`M ${b0[0]} ${b0[1]} Q ${bc[0]} ${bc[1]} ${b1[0]} ${b1[1]}`, opt({ strokeWidth: 1.2, seed: next() }));
  const flags = ["#e0b04a", "#b5443a", "#4f8a6b", "#f1ead9", "#4a6fb5"];
  const n = Math.max(7, Math.round(W / 70));
  for (let i = 1; i < n; i++) {
    const t = i / n, u = 1 - t;
    const px = u * u * b0[0] + 2 * u * t * bc[0] + t * t * b1[0];
    const py = u * u * b0[1] + 2 * u * t * bc[1] + t * t * b1[1];
    const fw = Math.min(W * 0.022, 16);
    rc.polygon([[px - fw / 2, py], [px + fw / 2, py], [px, py + fw * 1.3]], opt({ fill: flags[i % flags.length], fillStyle: "solid", strokeWidth: 1, seed: next() }));
  }

  // Farol
  const fxp = W * 0.085;
  const lamp: Light = { x: fxp, y: H * 0.43, r: L * 0.36 };
  rc.line(fxp, H * 0.99, fxp, H * 0.45, opt({ strokeWidth: 4, stroke: "#2a2230", seed: next() }));
  rc.rectangle(fxp - L * 0.025, H * 0.4, L * 0.05, L * 0.065, opt({ fill: "#ffcf6b", fillStyle: "solid", strokeWidth: 2.2, seed: next() }));
  rc.polygon([[fxp - L * 0.035, H * 0.4], [fxp, H * 0.4 - L * 0.035], [fxp + L * 0.035, H * 0.4]], opt({ fill: "#2a2230", fillStyle: "solid", seed: next() }));

  if (conMesa) {
    // Mesa con cartas y mate
    const tX = W * 0.4, tW = Math.min(W * 0.4, 420), tY = H * 0.89;
    rc.rectangle(tX + tW * 0.08, tY, 6, H - tY + 10, opt({ fill: "#5a3a26", fillStyle: "solid", seed: next() }));
    rc.rectangle(tX + tW * 0.88, tY, 6, H - tY + 10, opt({ fill: "#5a3a26", fillStyle: "solid", seed: next() }));
    rc.rectangle(tX, tY - H * 0.02, tW, H * 0.035, opt({ fill: "#b5443a", fillStyle: "cross-hatch", hachureGap: 6, seed: next() }));

    const cw2 = Math.max(L * 0.07, 30), ch2 = cw2 * 1.4;
    const cards: [string, string, string][] = [["A", "♥", "#b5443a"], ["7", "♠", INK], ["J", "♦", "#b5443a"], ["★", "JK", INK]];
    cards.forEach(([v, suit, col], i) => {
      ctx.save();
      ctx.translate(tX + tW * 0.2 + i * cw2 * 0.62, tY - H * 0.02 - ch2 * 0.55);
      ctx.rotate((i - 1.5) * 0.16);
      rc.rectangle(-cw2 / 2, -ch2 / 2, cw2, ch2, opt({ fill: "#fbf6ea", fillStyle: "solid", strokeWidth: 1.4, seed: next() }));
      ctx.fillStyle = col;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `${Math.round(cw2 * 0.42)}px "Patrick Hand", cursive`;
      ctx.fillText(v, 0, -ch2 * 0.14);
      ctx.font = `${Math.round(cw2 * 0.34)}px "Patrick Hand", cursive`;
      ctx.fillText(suit, 0, ch2 * 0.2);
      ctx.restore();
    });

    const mx = tX + tW * 0.78, my = tY - H * 0.02;
    rc.rectangle(mx + L * 0.045, my - L * 0.12, L * 0.032, L * 0.12, opt({ fill: "#8fa3b3", fillStyle: "solid", seed: next() }));
    rc.rectangle(mx + L * 0.049, my - L * 0.135, L * 0.024, L * 0.018, opt({ fill: "#2a2230", fillStyle: "solid", seed: next() }));
    rc.ellipse(mx, my - L * 0.03, L * 0.05, L * 0.06, opt({ fill: "#7a5a3a", fillStyle: "solid", seed: next() }));
    rc.ellipse(mx, my - L * 0.058, L * 0.036, L * 0.012, opt({ fill: "#5d8a3c", fillStyle: "solid", strokeWidth: 1, seed: next() }));
    rc.line(mx + L * 0.004, my - L * 0.058, mx + L * 0.02, my - L * 0.1, opt({ stroke: "#c9ced4", strokeWidth: 2, seed: next() }));
  }

  // Estrellas (posiciones fijas, se animan en drawLights)
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: Math.round((W * H) / 9000) }, () => ({
    x: rnd() * W, y: rnd() * H * 0.45, s: 0.6 + rnd() * 1.4, p: rnd() * Math.PI * 2, k: 0.6 + rnd() * 1.6,
  })).filter((st) => Math.hypot(st.x - moon.x, st.y - moon.y) > moon.r * 1.6);

  return { stars, lamp, moon };
}

export function drawLights(canvas: HTMLCanvasElement, lights: SceneLights, W: number, H: number, dpr: number, time: number, still: boolean) {
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#f6efd8";
  for (const st of lights.stars) {
    ctx.globalAlpha = still ? 0.8 : Math.max(0.1, 0.45 + 0.45 * Math.sin(time * st.k + st.p));
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const { lamp, moon } = lights;
  const flick = still ? 1 : 1 + 0.05 * Math.sin(time * 7.3) + 0.03 * Math.sin(time * 13.1);
  const g = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, lamp.r * flick);
  g.addColorStop(0, "rgba(255, 207, 107, .42)");
  g.addColorStop(0.35, "rgba(255, 190, 90, .14)");
  g.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const m = ctx.createRadialGradient(moon.x, moon.y, moon.r, moon.x, moon.y, moon.r * 3);
  m.addColorStop(0, "rgba(243, 230, 181, .22)");
  m.addColorStop(1, "rgba(243, 230, 181, 0)");
  ctx.fillStyle = m;
  ctx.fillRect(0, 0, W, H);
}
