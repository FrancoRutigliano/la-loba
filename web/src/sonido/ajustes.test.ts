import { describe, expect, it } from "vitest";
import { DEFECTO, parsear } from "./ajustes";

describe("ajustes de sonido", () => {
  it("sin nada guardado usa los de siempre", () => {
    expect(parsear(null)).toEqual(DEFECTO);
  });

  it("lee lo guardado", () => {
    expect(parsear('{"musica":0.2,"efectos":1,"mudo":true}')).toEqual({ musica: 0.2, efectos: 1, mudo: true });
  });

  it("tolera basura y valores fuera de rango", () => {
    expect(parsear("no es json")).toEqual(DEFECTO);
    expect(parsear('{"musica":7,"efectos":-1,"mudo":"si"}')).toEqual({ musica: 1, efectos: 0, mudo: false });
    expect(parsear('{"musica":"fuerte"}')).toEqual(DEFECTO);
  });
});
