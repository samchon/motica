import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartWheelbarrow } from "./buildCartWheelbarrow";

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

function nearVector(actual: IAutoMovieVector3, x: number, y: number, z: number): void {
  near(actual.x, x);
  near(actual.y, y);
  near(actual.z, z);
}

/** The carrier `build` makes from the figures `d`. */
function built(build: CartBuild, d: Partial<Record<AutoMovieArchetypeCart.Dimension, number>>) {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>({
    id: "cart",
    name: "cart",
    material: "wood",
    draw: new AutoMovieArchetypeDrawSession("cart", AutoMovieArchetypeCart.UNITS, undefined),
  });
  build(builder, d);
  return builder.build(100);
}

describe("buildCartWheelbarrow", (): void => {
  // A 1.5 m barrow on a 0.4 m wheel, its 35 mm grips 0.6 m apart and 0.6 m high.
  const barrow = built(buildCartWheelbarrow, {
    gripDiameter: 0.035,
    wheelDiameter: 0.4,
    length: 1.5,
    handleHeight: 0.6,
    width: 0.6,
    handleSpacing: 0.6,
  });

  test("holds each grip at the back end, half the spacing out, at the handle height", (): void => {
    for (const [side, sign] of [["left", 1], ["right", -1]] satisfies ["left" | "right", number][]) {
      const handle: IAutoMovieAffordance = barrow.affordance(`${side}Handle`);
      near(handle.frame.translation.x, sign * 0.3);
      near(handle.frame.translation.y, 0.6);
      near(handle.frame.translation.z + 0.75, (handle.length ?? Number.NaN) / 2);
      near(handle.aperture, 0.035);
    }
  });

  test("loads the 0.88 m tray 0.2 m under the grips, its front a wheel's diameter less 0.2 m from the nose", (): void => {
    const load: IAutoMovieAffordance = barrow.affordance("load");
    nearVector(load.frame.translation, 0, 0.4, 0.75 - 0.4 - 0.44 + 0.2);
    near(load.width, 0.6);
    near(load.depth, 0.88);
  });
});
