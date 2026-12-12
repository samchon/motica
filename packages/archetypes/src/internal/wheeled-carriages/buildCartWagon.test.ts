import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartWagon } from "./buildCartWagon";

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

describe("buildCartWagon", (): void => {
  // 1.2 m rear and 0.9 m front wheels 2 m apart under a 3 by 1.1 m bed 0.6 m deep.
  const wagon = built(buildCartWagon, {
    track: 1.6,
    poleLength: 3,
    wheelDiameter: 1.2,
    frontWheelDiameter: 0.9,
    wheelbase: 2,
    length: 3,
    width: 1.1,
    bedDepth: 0.6,
  });

  test("centres the bed between the axles, its floor over the rear wheels", (): void => {
    const bed: IAutoMovieAffordance = wagon.affordance("bed");
    near(bed.frame.translation.x, 0);
    near(bed.frame.translation.z, 1);
    assert.ok(bed.frame.translation.y > 0.6, "the floor clears the rear wheels");
    near(bed.width, 1.1);
    near(bed.depth, 3);
  });

  test("runs on the steering gear, its tongue the pole's length", (): void => {
    nearVector(wagon.affordance("frontAxle").frame.translation, 0, 0.45, 2);
    const tip: IAutoMovieVector3 = wagon.affordance("coupling").frame.translation;
    near(Math.hypot(tip.y - 0.45, tip.z - 2), 3);
  });
});
