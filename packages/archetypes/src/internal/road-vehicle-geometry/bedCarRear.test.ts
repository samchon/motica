import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import { bedCarRear } from "./bedCarRear";
import { layoutCarBody } from "./layoutCarBody";

type Rear = ReturnType<AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>["build"]>;

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

function nearVector(actual: IAutoMovieVector3, x: number, y: number, z: number): void {
  near(actual.x, x);
  near(actual.y, y);
  near(actual.z, z);
}

/** Check a box part's size and centre. */
function check(
  car: Rear,
  id: string,
  size: readonly [number, number, number],
  at: readonly [number, number, number],
): void {
  const part: IAutoMovieModelPart | undefined = car.parts.find(
    (candidate: IAutoMovieModelPart): boolean => candidate.id === id,
  );
  assert.ok(part !== undefined, `${id} is built`);
  const { geometry, transform } = part;
  assert.ok(geometry.type === "primitive" && geometry.shape.type === "box", `${id} is a box`);
  assert.ok(transform !== null, `${id} is placed`);
  nearVector({ x: geometry.shape.width, y: geometry.shape.height, z: geometry.shape.depth }, ...size);
  nearVector(transform.translation, ...at);
}

describe("bedCarRear", (): void => {
  test("sets a pickup's bed between sides that fill the body outside it, its tailgate opening to level", (): void => {
    // A 1.8 m bed from the rear at -2.486, its rail 1.25 m up, 1.5 m wide inside a 1.8 m body.
    const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>({
      id: "car",
      name: "car",
      material: "steel",
      draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>("car", CAR_RECIPE_UNITS, undefined),
    });
    bedCarRear(
      builder,
      layoutCarBody("pickup", 1, {
        wheelbase: 2.8,
        length: 4.8,
        width: 1.8,
        height: 1.45,
        seatHeight: 0.27,
        bedLength: 1.8,
        bedFloor: 0.75,
        bedDepth: 0.5,
        bedWidth: 1.5,
      }),
    );
    const pickup: Rear = builder.build(1000);
    check(pickup, "cab-back", [1.8, 1.15, 0.04], [0, 0.875, -0.666]);
    check(pickup, "bed-floor", [1.5, 0.06, 1.8], [0, 0.72, -1.586]);
    check(pickup, "bed-left", [0.15, 0.56, 1.8], [0.825, 0.97, -1.586]);
    check(pickup, "bed-right", [0.15, 0.56, 1.8], [-0.825, 0.97, -1.586]);
    check(pickup, "tailgate", [1.5, 0.5, 0.04], [0, 1, -2.466]);
    const hinge: IAutoMovieAffordance = pickup.affordance("tailgate");
    nearVector(hinge.frame.translation, 0, 0.75, -2.466);
    assert.equal(hinge.travel, 90);
    assert.deepEqual(hinge.parts, ["tailgate"]);
    // The grip hooks the tailgate's top edge on its outer face, facing back toward the opener and riding the hinge.
    const grip: IAutoMovieAffordance = pickup.affordance("tailgateGrip");
    assert.deepEqual([grip.kind, grip.grip, grip.rides], ["handle", "hook", "tailgate"]);
    nearVector(grip.frame.translation, 0, 1.25, -2.486);
    nearVector(AutoMovieArchetypeFrame.axis(grip.frame, "y"), 0, 0, -1);
    nearVector(AutoMovieArchetypeFrame.axis(grip.frame, "x"), 1, 0, 0);
    near(grip.aperture, 0.04);
    near(grip.length, 0.12);
    const bed: IAutoMovieAffordance = pickup.affordance("bed");
    nearVector(bed.frame.translation, 0, 0.75, -1.586);
    near(bed.width, 1.5);
    near(bed.depth, 1.8);
  });
});
