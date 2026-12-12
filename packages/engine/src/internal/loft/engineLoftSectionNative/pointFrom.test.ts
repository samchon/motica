import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieViewConic } from "@automovie/interface";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";

import { pointFrom } from "./pointFrom";
import { prepare } from "./prepare";

const E: number = Math.SQRT2 - 1;

describe("pointFrom", () => {
  test("reads the circle of equal extents at the ellipse shoulder", () => {
    const point: ReturnType<typeof pointFrom> = pointFrom(
      requireGeometryValue(prepare({ extents: [5, 5, 5, 5], shoulders: [E, E, E, E] })),
    );
    for (const phi of [0, 0.4, Math.PI / 2, 2.5, 4, 5.9]) {
      const [x, z] = requireGeometryValue(point(phi));
      assert.ok(Math.abs(x - 5 * Math.cos(phi)) < 1e-9, `${phi}`);
      assert.ok(Math.abs(z - 5 * Math.sin(phi)) < 1e-9, `${phi}`);
    }
  });

  test("refuses prepared geometry that carries a failure", () => {
    const geometry: IAutoMovieViewConic.ICurve = requireGeometryValue(prepare({
      extents: [5, 5, 5, 5],
      shoulders: [E, E, E, E],
    }));
    assert.match(
      readGeometryRefusal(pointFrom({ ...geometry, failure: "no conic" })(0)),
      /Native value source: no conic/,
    );
  });
});
