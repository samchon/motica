import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMoviePhysicalShapeSphere } from "@automovie/interface";

import { prepareRoundImpact } from "./prepareRoundImpact";

function sphere(radius: number): IAutoMoviePhysicalShapeSphere {
  return { id: "s", kind: "sphere", material: "solid", radius, transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } };
}

describe("prepareRoundImpact", () => {
  test("refuses the first shape before the second", () => {
    const both = prepareRoundImpact(sphere(-1), sphere(0));
    assert.ok(!both.success && both.axis === "a.radius");
    const second = prepareRoundImpact(sphere(1), sphere(0));
    assert.ok(!second.success && second.axis === "b.radius");
  });

  test("binds two admitted spheres to the time their gap closes", () => {
    const pair = prepareRoundImpact(sphere(0.5), sphere(0.5));
    assert.ok(pair.success);
    const interval = { start: 0, end: 1 };
    const rotation = { x: 0, y: 0, z: 0, w: 1 };
    const paths = pair.value.preparePaths(
      { type: "affine", interval, origin: { position: { x: -5, y: 0, z: 0 }, rotation }, velocity: { x: 10, y: 0, z: 0 } },
      { type: "affine", interval, origin: { position: { x: 2, y: 0, z: 0 }, rotation }, velocity: { x: 0, y: 0, z: 0 } },
    );
    assert.ok(paths.success);
    const first = paths.value.first(interval).value;
    assert.ok(first.type === "hits");
    // Centres 1 m apart when -5 + 10 t = 1.
    assert.ok(Math.abs(first.time - 0.6) <= 1e-9);
  });
});
