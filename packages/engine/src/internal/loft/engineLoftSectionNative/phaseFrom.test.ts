import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftSectionPhase, IAutoMovieViewConic } from "@automovie/interface";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";

import { phaseFrom } from "./phaseFrom";
import { prepare } from "./prepare";

const E: number = Math.SQRT2 - 1;

describe("phaseFrom", () => {
  test("reads a circle's point, tangent and inward second derivative", () => {
    const read: ReturnType<typeof phaseFrom> = phaseFrom(
      requireGeometryValue(prepare({ extents: [2, 2, 2, 2], shoulders: [E, E, E, E] })),
    );
    for (const phi of [0.3, 1.9, 3.5, 5.2]) {
      const c: number = Math.cos(phi);
      const s: number = Math.sin(phi);
      const out: IAutoMovieLoftSectionPhase = requireGeometryValue(read(phi));
      const expected: [number, number][] = [
        [2 * c, 2 * s],
        [-2 * s, 2 * c],
        [-2 * c, -2 * s],
      ];
      [out.p, out.t, out.tt].forEach((v: number[], k: number): void => {
        assert.ok(Math.abs(v[0]! - expected[k]![0]) < 1e-8, `${phi} ${k}`);
        assert.ok(Math.abs(v[1]! - expected[k]![1]) < 1e-8, `${phi} ${k}`);
      });
    }
  });

  test("refuses prepared geometry that carries a failure", () => {
    const geometry: IAutoMovieViewConic.ICurve = requireGeometryValue(prepare({
      extents: [2, 2, 2, 2],
      shoulders: [E, E, E, E],
    }));
    assert.match(
      readGeometryRefusal(phaseFrom({ ...geometry, failure: "bad" })(0)),
      /Native value source: bad/,
    );
  });
});
