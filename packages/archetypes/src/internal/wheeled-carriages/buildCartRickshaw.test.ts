import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { CartBuild } from "./CartBuild";
import { buildCartRickshaw } from "./buildCartRickshaw";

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

describe("buildCartRickshaw", (): void => {
  // A 2.1 m rickshaw, 1 m wide on 1.08 m wheels, its shafts held 0.8 m high.
  const rickshaw = built(buildCartRickshaw, { wheelDiameter: 1.08, width: 1, length: 2.1, gripHeight: 0.8 });

  test("runs the wheels an inch inside the width, under the origin", (): void => {
    nearVector(rickshaw.affordance("leftSpin").frame.translation, (1 - 0.0254) / 2, 0.54, 0);
  });

  test("hooks the runner where both shafts are held, at the grip height", (): void => {
    const coupling: IAutoMovieVector3 = rickshaw.affordance("coupling").frame.translation;
    near(coupling.y, 0.8);
    for (const side of ["left", "right"] satisfies ("left" | "right")[]) {
      const shaft: IAutoMovieAffordance = rickshaw.affordance(`${side}Shaft`);
      near(shaft.frame.translation.y, 0.8);
      near(shaft.frame.translation.z, coupling.z);
      // The held run ends at the shaft's tip, a wheel's radius short of the length.
      near(shaft.frame.translation.z + (shaft.length ?? Number.NaN) / 2, 2.1 - 0.54);
    }
    near(
      rickshaw.affordance("leftShaft").frame.translation.x,
      -rickshaw.affordance("rightShaft").frame.translation.x,
    );
  });

  test("lays the footboard ahead of the seat, at the axle's top", (): void => {
    const seat: IAutoMovieAffordance = rickshaw.affordance("seat");
    const board: IAutoMovieAffordance = rickshaw.affordance("footboard");
    near(board.frame.translation.y, 0.58);
    near(board.frame.translation.z - (board.depth ?? Number.NaN) / 2, seat.frame.translation.z);
    near(board.width, seat.width ?? Number.NaN);
  });
});
