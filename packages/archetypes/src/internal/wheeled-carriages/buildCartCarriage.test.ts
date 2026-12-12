import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartCarriage } from "./buildCartCarriage";

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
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

describe("buildCartCarriage", (): void => {
  // A 3.6 m, 2 m high body on 1.2 m rear and 0.9 m front wheels 2.4 m apart.
  const carriage = built(buildCartCarriage, {
    width: 1.8,
    height: 2,
    length: 3.6,
    wheelbase: 2.4,
    frontWheelDiameter: 0.9,
    wheelDiameter: 1.2,
  });

  test("seats the passengers across the back of the body centred on the wheelbase, under the 2 m roof", (): void => {
    const seat: IAutoMovieAffordance = carriage.affordance("seat");
    // The body runs from 1.2 - 1.8 m to the front wheel; the seat's edge stands 0.55 m inside its back.
    near(seat.frame.translation.z, -0.6 + 0.55);
    near(seat.frame.translation.y + (seat.back ?? Number.NaN), 2 - 0.2);
  });

  test("seats the driver on the box over the front axle, the reins' hands ahead and either side of it", (): void => {
    const box: IAutoMovieAffordance = carriage.affordance("box");
    near(box.frame.translation.z, 2.4 + 0.225);
    const left: IAutoMovieVector3 = carriage.affordance("leftLineGrip").frame.translation;
    const right: IAutoMovieVector3 = carriage.affordance("rightLineGrip").frame.translation;
    near(left.x, -right.x);
    near(left.y, right.y);
    assert.ok(left.z > box.frame.translation.z && left.y > box.frame.translation.y, "the hands lead the box");
  });

  test("hangs a door on each side", (): void => {
    for (const side of ["left", "right"] satisfies ("left" | "right")[]) assert.equal(carriage.affordance(`${side}Door`).kind, "hinge");
  });
});
