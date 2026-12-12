import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import { layoutCarBody } from "./layoutCarBody";
import { vanCarRear } from "./vanCarRear";

type Rear = ReturnType<AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>["build"]>;

/** A reference van body. */
const VAN: Readonly<Partial<Record<AutoMovieArchetypeCar.Dimension, number>>> = {
  wheelbase: 2.8,
  length: 4.8,
  width: 1.8,
  height: 2,
  seatHeight: 0.27,
  sideStep: 0.42,
  loadLength: 2.6,
  sideDoorWidth: 1,
  cargoFloor: 0.55,
};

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

describe("vanCarRear", (): void => {
  test("closes a van's load bay behind a bulkhead, leaving the sliding door's opening in the kerb wall", (): void => {
    // Floor 0.42, roof 2.0, the bulkhead 2.6 m inside the rear doors' panel at 0.154.
    const van: Rear = rear();
    check(van, "bulkhead", [1.8, 1.58, 0.04], [0, 1.21, 0.174]);
    check(van, "cargo-floor", [1.8, 0.13, 2.64], [0, 0.485, -1.166]);
    check(van, "rear-door-left", [0.9, 1.45, 0.04], [0.45, 1.275, -2.466]);
    check(van, "rear-door-right", [0.9, 1.45, 0.04], [-0.45, 1.275, -2.466]);
    // The walls end at the rear doors' inner face, so a door swings clear of them.
    check(van, "side-driver", [0.04, 1.58, 2.6], [0.88, 1.21, -1.146]);
    check(van, "side-kerb-rear", [0.04, 1.58, 1.6], [-0.88, 1.21, -1.646]);
    const cargo: IAutoMovieAffordance = van.affordance("cargo");
    nearVector(cargo.frame.translation, 0, 0.55, -1.166);
    near(cargo.width, 1.72);
    near(cargo.depth, 2.6);
  });

  test("hinges each rear door at its outer edge on the rear face, swinging out behind the van to lie flat beside the body", (): void => {
    const van: Rear = rear();
    for (const [side, sign] of [
      ["Left", 1],
      ["Right", -1],
    ] as const) {
      const hinge: IAutoMovieAffordance = van.affordance(`cargo${side}Door`);
      assert.equal(hinge.kind, "hinge");
      nearVector(hinge.frame.translation, sign * 0.9, 1.275, -2.486);
      assert.equal(hinge.travel, 180);
      assert.deepEqual(hinge.parts, [`rear-door-${side.toLowerCase()}`, `rear-door-handle-${side.toLowerCase()}`]);
      // The leaf runs from its hinge toward the middle along the frame's +X; a quarter turn about +Y points it back, out of the van.
      const along: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(hinge.frame, "x");
      const axis: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(hinge.frame, "y");
      nearVector(along, -sign, 0, 0);
      const turned: IAutoMovieVector3 = AutoMovieEngineVector3.cross(axis, along);
      nearVector(turned, 0, 0, -1);
      const handle: IAutoMovieAffordance = van.affordance(`cargo${side}DoorHandle`);
      assert.deepEqual([handle.kind, handle.grip, handle.rides], ["handle", "hook", `cargo${side}Door`]);
      nearVector(AutoMovieArchetypeFrame.axis(handle.frame, "y"), 0, 0, -1);
      near(handle.length, 0.12);
    }
  });
});

/** The van's rear at the reference body. */
function rear(): Rear {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>({
    id: "car",
    name: "car",
    material: "steel",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>("car", CAR_RECIPE_UNITS, undefined),
  });
  vanCarRear(builder, layoutCarBody("van", 1, VAN));
  return builder.build(1000);
}
