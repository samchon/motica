import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import { bootCarRear } from "./bootCarRear";
import { layoutCarBody } from "./layoutCarBody";

type Rear = ReturnType<AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>["build"]>;

const BODY: Readonly<Partial<Record<AutoMovieArchetypeCar.Dimension, number>>> = {
  wheelbase: 2.8,
  length: 4.8,
  width: 1.8,
  height: 1.45,
  seatHeight: 0.27,
  bootSwing: 80,
};

function rear(kind: "sedan" | "hatchback"): Rear {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>({
    id: "car",
    name: "car",
    material: "steel",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>("car", CAR_RECIPE_UNITS, undefined),
  });
  bootCarRear(builder, layoutCarBody(kind, 1, BODY));
  return builder.build(1000);
}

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

describe("bootCarRear", (): void => {
  test("boxes a sedan's boot from the back to the rear, walls to the belt, its lid hinged at the back", (): void => {
    // Back -1.2376, rear -2.486: a 1.2484 m boot whose middle is -1.8618, floor 0.3, belt 0.921.
    const sedan: Rear = rear("sedan");
    check(sedan, "boot", [1.8, 0.1, 1.2484], [0, 0.35, -1.8618]);
    check(sedan, "boot-left", [0.04, 0.521, 1.2484], [0.88, 0.6605, -1.8618]);
    check(sedan, "boot-right", [0.04, 0.521, 1.2484], [-0.88, 0.6605, -1.8618]);
    check(sedan, "boot-back", [1.8, 0.521, 0.04], [0, 0.6605, -2.466]);
    check(sedan, "boot-lid", [1.76, 0.03, 1.2484], [0, 0.936, -1.8618]);
    const hinge: IAutoMovieAffordance = sedan.affordance("boot");
    assert.equal(hinge.kind, "hinge");
    nearVector(hinge.frame.translation, 0, 0.951, -1.2376);
    assert.equal(hinge.travel, 80);
    assert.deepEqual(hinge.parts, ["boot-lid"]);
    const load: IAutoMovieAffordance = sedan.affordance("load");
    nearVector(load.frame.translation, 0, 0.4, -1.8618);
    near(load.width, 1.72);
    near(load.depth, 1.2084);
    // The lid's rear edge, 0.921 to 0.951 m up at the rear.
    grip(sedan, [0, 0.936, -2.486], 0.03);
  });

  test("walls a hatchback's boot to the roof and hinges its tailgate under the roof at the rear", (): void => {
    const hatchback: Rear = rear("hatchback");
    check(hatchback, "boot-left", [0.04, 1.01, 1.2484], [0.88, 0.905, -1.8618]);
    check(hatchback, "boot-roof", [1.8, 0.04, 1.2484], [0, 1.43, -1.8618]);
    check(hatchback, "boot-lid", [1.76, 1.01, 0.04], [0, 0.905, -2.466]);
    nearVector(hatchback.affordance("boot").frame.translation, 0, 1.41, -2.466);
    // The tailgate's bottom edge rests on the boot's floor 0.4 m up, so the grip takes its outer face.
    grip(hatchback, [0, 0.4, -2.486], 0.04);
  });
});

/** Check the boot's grip: a hook on the lid's free edge, facing back toward the opener and riding the hinge. */
function grip(car: Rear, at: readonly [number, number, number], aperture: number): void {
  const handle: IAutoMovieAffordance = car.affordance("bootGrip");
  assert.deepEqual([handle.kind, handle.grip, handle.rides], ["handle", "hook", "boot"]);
  nearVector(handle.frame.translation, ...at);
  nearVector(AutoMovieArchetypeFrame.axis(handle.frame, "y"), 0, 0, -1);
  nearVector(AutoMovieArchetypeFrame.axis(handle.frame, "x"), 1, 0, 0);
  near(handle.aperture, aperture);
  near(handle.length, 0.12);
}
