import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartTrolley } from "./buildCartTrolley";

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

describe("buildCartTrolley", (): void => {
  // A 0.9 by 0.55 m trolley on 125 mm castors, its 30 mm bar 1 m high.
  const trolley = built(buildCartTrolley, {
    gripDiameter: 0.03,
    wheelDiameter: 0.125,
    length: 0.9,
    width: 0.55,
    handleHeight: 1,
  });

  test("pushes by one bar across the back, a hand on each half of it", (): void => {
    nearVector(trolley.affordance("handle").frame.translation, 0, 1, -0.45 + 0.015);
    for (const [id, sign] of [["leftHandle", 1], ["rightHandle", -1]] satisfies [AutoMovieArchetypeCart.Affordance, number][]) {
      const hand: IAutoMovieAffordance = trolley.affordance(id);
      nearVector(hand.frame.translation, (sign * 0.55) / 4, 1, -0.45 + 0.015);
      near(hand.length, 0.275);
      near(hand.aperture, 0.03);
    }
  });

  test("loads the basket 0.3 m over the castors, short of the bar by 0.15 m", (): void => {
    const load: IAutoMovieAffordance = trolley.affordance("load");
    nearVector(load.frame.translation, 0, 0.425, 0.075);
    near(load.width, 0.55);
    near(load.depth, 0.75);
  });
});
