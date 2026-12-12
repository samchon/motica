import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartLimber } from "./buildCartLimber";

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

describe("buildCartLimber", (): void => {
  // 1.4 m wheels, a 2 m frame and a 3 m pole.
  const limber = built(buildCartLimber, { wheelDiameter: 1.4, length: 2, poleLength: 3, track: 1.5 });

  test("hooks the coupling at the pole's tip, the frame and pole ahead of the pintle", (): void => {
    const coupling: IAutoMovieAffordance = limber.affordance("coupling");
    const pintle: IAutoMovieAffordance = limber.affordance("pintle");
    near(coupling.frame.translation.y, 0.74);
    // The pintle's hook is 8 cm behind the frame's rear end.
    near(coupling.frame.translation.z - pintle.frame.translation.z, 2 + 3 + 0.08);
  });

  test("seats the gunner on the chest's lid, hinged at its rear edge", (): void => {
    const seat: IAutoMovieAffordance = limber.affordance("seat");
    const lid: IAutoMovieAffordance = limber.affordance("chest");
    assert.equal(lid.kind, "hinge");
    assert.deepEqual(lid.parts, ["chest-lid"]);
    near(lid.frame.translation.y, seat.frame.translation.y);
    near(lid.frame.translation.z, -seat.frame.translation.z);
    near(seat.depth, 2 * seat.frame.translation.z);
  });

  test("rolls on one pair of wheels under the origin", (): void => {
    nearVector(limber.affordance("leftSpin").frame.translation, 0.75, 0.7, 0);
  });
});
