import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieViewConic } from "@automovie/interface";

import { prepare } from "./prepare";

const E: number = Math.SQRT2 - 1;

describe("prepare", () => {
  test("prepares equal extents at the ellipse shoulder without a failure", () => {
    const geometry: IAutoMovieViewConic.ICurve = requireGeometryValue(prepare({
      extents: [5, 5, 5, 5],
      shoulders: [E, E, E, E],
    }));
    assert.equal(geometry.failure, null);
  });

  test("leaves its inputs unchanged", () => {
    const extents: number[] = [5, 4, 3, 2];
    const shoulders: number[] = [E, 0.5, E, 0.3];
    prepare({ extents, shoulders });
    assert.deepEqual(extents, [5, 4, 3, 2]);
    assert.deepEqual(shoulders, [E, 0.5, E, 0.3]);
  });
});
