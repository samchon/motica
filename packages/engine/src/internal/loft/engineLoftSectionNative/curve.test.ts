import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionNative } from "@automovie/interface";

import { curve } from "./curve";

const E: number = Math.SQRT2 - 1;

describe("curve", () => {
  for (const [name, touch] of [
    ["four-quarter section", undefined],
    ["chain with zero touch offsets", [0, 0, 0, 0]],
  ] as const)
    test(`prepares agreeing point and phase readers of a ${name}`, () => {
      const read: IAutoMovieLoftSectionNative.ICurve = requireGeometryValue(curve({
        extents: [2, 2, 2, 2],
        shoulders: [E, E, E, E],
        ...(touch === undefined ? {} : { touch: [...touch] }),
      }));
      for (const phi of [0.5, 2.5, 4.5]) {
        const [x, z] = requireGeometryValue(read.point(phi));
        assert.ok(Math.abs(x - 2 * Math.cos(phi)) < 1e-9);
        assert.ok(Math.abs(z - 2 * Math.sin(phi)) < 1e-9);
        const p: number[] = requireGeometryValue(read.phase(phi)).p;
        assert.ok(Math.abs(p[0]! - x) < 1e-12);
        assert.ok(Math.abs(p[1]! - z) < 1e-12);
      }
    });
});
