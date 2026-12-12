import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartHorseCart } from "./buildCartHorseCart";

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

describe("buildCartHorseCart", (): void => {
  // A 1.6 m horse's cart on 1.1 m wheels, 1.45 m track, its seat 1.1 m high and its shafts 2.3 m.
  const cart = built(buildCartHorseCart, {
    wheelDiameter: 1.1,
    withersHeight: 1.6,
    girth: 1.9,
    shaftLength: 2.3,
    seatHeight: 1.1,
    track: 1.45,
  });

  test("seats the driver 0.15 m ahead of the axle at the seat height, the footboard running on from the seat's edge", (): void => {
    const seat: IAutoMovieAffordance = cart.affordance("seat");
    nearVector(seat.frame.translation, 0, 1.1, 0.15);
    near(seat.width, 2 * (0.725 - 0.08) - 0.1);
    const board: IAutoMovieAffordance = cart.affordance("footboard");
    near(board.frame.translation.y, 0.59);
    near(board.frame.translation.z - (board.depth ?? Number.NaN) / 2, 0.15);
  });

  test("hooks the horse on the centreline ahead of the axle", (): void => {
    const coupling: IAutoMovieVector3 = cart.affordance("coupling").frame.translation;
    near(coupling.x, 0);
    assert.ok(coupling.z > 0, "the horse stands ahead");
  });

  test("holds the driving lines' hands mirror-symmetric about the centreline", (): void => {
    const left: IAutoMovieVector3 = cart.affordance("leftLineGrip").frame.translation;
    const right: IAutoMovieVector3 = cart.affordance("rightLineGrip").frame.translation;
    near(left.x, -right.x);
    near(left.y, right.y);
    near(left.z, right.z);
  });
});
