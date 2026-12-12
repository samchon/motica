import assert from "node:assert/strict";
import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionPhase } from "@automovie/interface";

import { phase } from "./phase";

const E: number = Math.SQRT2 - 1;

describe("phase", () => {
  for (const [name, touch] of [
    ["four-quarter section", undefined],
    ["chain with zero touch offsets", [0, 0, 0, 0]],
  ] as const)
    test(`reads a circle's tangent and second derivative from a ${name}`, () => {
      const read: ReturnType<typeof phase> = phase({
        extents: [3, 3, 3, 3],
        shoulders: [E, E, E, E],
        ...(touch === undefined ? {} : { touch: [...touch] }),
      });
      for (const phi of [0.1, 1.7, 3.3, 4.9]) {
        const c: number = Math.cos(phi);
        const s: number = Math.sin(phi);
        const out: IAutoMovieLoftSectionPhase = requireLoftSample(read, phi);
        assert.ok(Math.abs(out.t[0]! + 3 * s) < 1e-8, `${phi}`);
        assert.ok(Math.abs(out.t[1]! - 3 * c) < 1e-8, `${phi}`);
        assert.ok(Math.abs(out.tt[0]! + 3 * c) < 1e-7, `${phi}`);
        assert.ok(Math.abs(out.tt[1]! + 3 * s) < 1e-7, `${phi}`);
      }
    });
});
