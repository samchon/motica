import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeSeesaw } from "../../architecture/AutoMovieArchetypeSeesaw";
import { rideSeesaw } from "./rideSeesaw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const PLACEMENT: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};
const RIDE: AutoMovieArchetypeSeesaw.IRideParams = { settle: 1, pushes: [3, 5.5], swing: 1.2 };

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

function drawn(value: number | undefined, label: string): number {
  assert(value !== undefined, `${label} drawn`);
  return value;
}

function frontEnd(seesaw: Extract<ReturnType<typeof AutoMovieArchetypeSeesaw.create>, IAutoMovieResult.ISuccess<unknown>>["value"], beam: IAutoMovieTransform) {
  const end = AutoMovieEngineQuaternion.rotateVector(beam.rotation, AutoMovieEngineVector3.create(0, 0, drawn(seesaw.dimensions.length, "length") / 2));
  return AutoMovieEngineVector3.add(beam.translation, end);
}

describe("rideSeesaw", (): void => {
  test("rests an end on the ground at the limit angle", (): void => {
    const seesaw = requireArchetypeFixture(AutoMovieArchetypeSeesaw.create({}, 1));
    const ride = requireArchetypeFixture(rideSeesaw(seesaw, PLACEMENT, RIDE));
    near(Math.sin((ride.limit * Math.PI) / 180), drawn(seesaw.dimensions.pivot, "pivot") / (drawn(seesaw.dimensions.length, "length") / 2), 1e-12, "limit");
    near(frontEnd(seesaw, ride.beam(RIDE.settle + RIDE.swing)).y, 0, 1e-9, "front end on the ground after the drop");
  });

  test("holds the beam level until let go, then drops the front end over one rock, at rest at both ends", (): void => {
    const seesaw = requireArchetypeFixture(AutoMovieArchetypeSeesaw.create({}, 2));
    const ride = requireArchetypeFixture(rideSeesaw(seesaw, PLACEMENT, RIDE));
    for (const t of [-1, 0, RIDE.settle]) near(ride.angle(t), 0, 0, `level at ${t}`);
    near(ride.angle(RIDE.settle + RIDE.swing / 2), ride.limit / 2, 1e-12, "halfway at mid-rock");
    near(ride.angle(RIDE.settle + RIDE.swing), ride.limit, 1e-12, "down at the rock's end");
    const h: number = 1e-4;
    near((ride.angle(RIDE.settle + h) - ride.angle(RIDE.settle)) / h, 0, 1e-3, "leaves rest");
    near((ride.angle(RIDE.settle + RIDE.swing) - ride.angle(RIDE.settle + RIDE.swing - h)) / h, 0, 1e-3, "arrives at rest");
  });

  test("rocks to the other end at each push-off, staying there until the next", (): void => {
    const seesaw = requireArchetypeFixture(AutoMovieArchetypeSeesaw.create({}, 3));
    const ride = requireArchetypeFixture(rideSeesaw(seesaw, PLACEMENT, RIDE));
    near(ride.angle(3), ride.limit, 1e-12, "low until the first push");
    near(ride.angle(3 + RIDE.swing / 2), 0, 1e-12, "level mid-rock");
    near(ride.angle(3 + RIDE.swing), -ride.limit, 1e-12, "back end down");
    near(ride.angle(5.5), -ride.limit, 1e-12, "held until the second push");
    near(ride.angle(5.5 + RIDE.swing), ride.limit, 1e-12, "front end down again");
    near(ride.angle(60), ride.limit, 1e-12, "rests after the last push");
  });

  test("raises the beam on the post's pivot", (): void => {
    const seesaw = requireArchetypeFixture(AutoMovieArchetypeSeesaw.create({}, 4));
    const ride = requireArchetypeFixture(rideSeesaw(seesaw, PLACEMENT, RIDE));
    assert.deepEqual(ride.beam(0).translation, { x: 0, y: drawn(seesaw.dimensions.pivot, "pivot"), z: 0 });
  });

  test("refuses push-offs closer than one rock, out of order, or a rock without duration", (): void => {
    const seesaw = requireArchetypeFixture(AutoMovieArchetypeSeesaw.create({}, 5));
    for (const ride of [
      { settle: 1, pushes: [1.5], swing: 1.2 },
      { settle: 1, pushes: [3, 3.5], swing: 1.2 },
      { settle: 1, pushes: [5, 3], swing: 1.2 },
      { settle: 1, pushes: [3], swing: 0 },
    ])
      assert.equal(rideSeesaw(seesaw, PLACEMENT, ride).success, false, JSON.stringify(ride));
  });
});
