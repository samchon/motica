import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartChariot } from "./buildCartChariot";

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

describe("buildCartChariot", (): void => {
  // 0.9 m wheels, a 1 by 0.45 m floor railed 0.75 m high, and a 2.5 m pole to a 1.45 m yoke.
  const chariot = built(buildCartChariot, {
    wheelDiameter: 0.9,
    floorWidth: 1,
    floorDepth: 0.45,
    railHeight: 0.75,
    withersHeight: 1.45,
    poleLength: 2.5,
    track: 1.5,
  });

  test("floors the car on the axle ahead of it, railed at its front", (): void => {
    const floor: IAutoMovieAffordance = chariot.affordance("floor");
    nearVector(floor.frame.translation, 0, 0.48, 0.225);
    near(floor.width, 1);
    near(floor.depth, 0.45);
    const rim: IAutoMovieAffordance = chariot.affordance("rim");
    nearVector(rim.frame.translation, 0, 1.23, 0.45);
    near(rim.length, 1);
  });

  test("rises the pole its length from the axle to the yoke on the withers", (): void => {
    // The pole rises 1 m over the 0.45 m axle, so it reaches sqrt(2.5^2 - 1) ahead.
    nearVector(chariot.affordance("coupling").frame.translation, 0, 1.45, Math.sqrt(5.25));
  });

  test("rolls on one pair of wheels under the origin", (): void => {
    nearVector(chariot.affordance("leftSpin").frame.translation, 0.75, 0.45, 0);
    nearVector(chariot.affordance("rightSpin").frame.translation, -0.75, 0.45, 0);
  });
});
