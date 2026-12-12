import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieViewConic } from "@automovie/interface";

import { cartesian } from "./cartesian";
import { locate } from "./locate";
import { prepare } from "./prepare";

const E: number = Math.SQRT2 - 1;

describe("locate", () => {
  test("reads the ray of a circle at a raw phase, radius first", () => {
    const geometry: IAutoMovieViewConic.ICurve = requireGeometryValue(prepare({
      extents: [3, 3, 3, 3],
      shoulders: [E, E, E, E],
    }));
    const ray: IAutoMovieViewConic.IRay = requireGeometryValue(locate(geometry, 2.2));
    assert.ok(Math.abs(ray.radial[0] - 3) < 1e-9);
    const [x, z] = cartesian(ray);
    assert.ok(Math.abs(x - 3 * Math.cos(2.2)) < 1e-9);
    assert.ok(Math.abs(z - 3 * Math.sin(2.2)) < 1e-9);
  });
});
