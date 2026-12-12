import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstructionPortField, IAutoMovieSolidSurface } from "@automovie/interface";


import { extendKeptSideConstructionPortBand } from "../construction-port/extendKeptSideConstructionPortBand";
import type { ICarrySolidBlendRailAcross } from "./ICarrySolidBlendRailAcross";
import type { ICarrySolidBlendRailChart } from "./ICarrySolidBlendRailChart";
import { carrySolidBlendRailRibbon } from "./carrySolidBlendRailRibbon";

describe("carrySolidBlendRailRibbon", () => {
  const surface = (domain?: [number, number]): IAutoMovieSolidSurface => ({
    name: "owner",
    orientation: 1,
    ...(domain === undefined ? {} : { domain }),
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [u, v, u * v],
        u: [1, 0, v],
        v: [0, 1, u],
        uu: [0, 0, 0],
        uv: [0, 0, 1],
        vv: [0, 0, 0],
      },
    }),
  });
  // The rail stands at stations 2..4; directions reach from -1 to 2 across.
  const edge: ICarrySolidBlendRailChart = {
    at: (c: number) => ({ p: [3 + Math.sin(c), c], d1: [Math.cos(c), 1], d2: [-Math.sin(c), 0] }),
    jerk: () => [0, 0],
    u: { bounds: [2, 4] } as IAutoMovieConstructionPortField.IField,
  };
  const into: ICarrySolidBlendRailAcross = {
    at: (c: number) => ({ p: [Math.cos(c), 0.5], d1: [-Math.sin(c), 0], d2: [-Math.cos(c), 0] }),
    bounds: [-1, 2],
  };

  test("sweeps the kept side of each direction without a domain", () => {
    const ribbon = carrySolidBlendRailRibbon(surface(), edge, into, 0.5)!;
    assert.deepEqual(ribbon(0.3, 1.2), extendKeptSideConstructionPortBand(surface(), edge.at(1.2), into.at(1.2), 0.3));
  });

  test("admits a reach within the owner's station domain", () => {
    // Stations 2 - 0.5 = 1.5 through 4 + 0.5 * 2 = 5.
    assert.notEqual(carrySolidBlendRailRibbon(surface([1.5, 5]), edge, into, 0.5), null);
  });

  test("refuses a reach past the owner's station domain", () => {
    assert.equal(carrySolidBlendRailRibbon(surface([1.6, 5]), edge, into, 0.5), null);
    assert.equal(carrySolidBlendRailRibbon(surface([1.5, 4.9]), edge, into, 0.5), null);
  });
});
