import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain, IAutoMovieSolidSurface } from "@automovie/interface";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";

import { sampler } from "./sampler";

describe("sampler", () => {
  const layers = [
    { y: 0, coefficients: [], slopes: [] },
    { y: 10, coefficients: [], slopes: [] },
  ];
  const solid = (surface: Partial<IAutoMovieSolidSurface>): IAutoMovieLoftChain =>
    ({ name: "c", order: 1, rule: "polar", samples: 4, layers, solid: { surface } }) as unknown as IAutoMovieLoftChain;

  test("reads a solid chain's own point reader", () => {
    const read: ReturnType<typeof sampler> = sampler(solid({
      point: (s: number, t: number) => ({ success: true, value: [s, t, 2] }),
    }), 3);
    assert.deepEqual(requireLoftSample(read, 0.25), [3, 0.25, 2]);
  });

  test("reads a solid chain's jet point without a point reader", () => {
    const read: ReturnType<typeof sampler> = sampler(solid({
      jet: (s: number, t: number) => ({
        success: true,
        value: { p: [s, t, 3], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] },
      }),
    }), 3);
    assert.deepEqual(requireLoftSample(read, 0.25), [3, 0.25, 3]);
  });

  test("refuses a station outside a solid chain's layers", () => {
    assert.match(readGeometryRefusal(sampler(solid({}), 11)), /outside chain/);
  });
});
