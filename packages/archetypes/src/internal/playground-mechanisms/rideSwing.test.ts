import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeSwing } from "../../architecture/AutoMovieArchetypeSwing";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { rideSwing } from "./rideSwing";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const PLACEMENT: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};
const RIDE: AutoMovieArchetypeSwing.IRideParams = { length: 1.8, start: 10, halves: 8, pumps: 5, increment: 4 };

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

function defined(value: number | undefined, label: string): number {
  assert(value !== undefined, `${label} defined`);
  return value;
}

function refusal(result: ReturnType<typeof rideSwing>): IAutoMovieArchetypeError {
  assert.equal(result.success, false);
  const [error] = result.errors;
  assert.ok(error);
  return error;
}

describe("rideSwing", (): void => {
  test("swings each half in the pendulum's half period, π √(L / g)", (): void => {
    const ride = requireArchetypeFixture(rideSwing(requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 1)), PLACEMENT, RIDE));
    near(ride.half, Math.PI * Math.sqrt(RIDE.length / AutoMovieEngineGravity.STANDARD), 1e-12, "half period");
  });

  test("alternates the turning points, widening each pumped half by the increment and keeping the rest", (): void => {
    const ride = requireArchetypeFixture(rideSwing(requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 1)), PLACEMENT, RIDE));
    assert.deepEqual(ride.turns, [10, -14, 18, -22, 26, -30, 30, -30, 30]);
  });

  test("caps the amplitude below 60 degrees", (): void => {
    const ride = requireArchetypeFixture(rideSwing(requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 1)), PLACEMENT, { ...RIDE, start: 50, halves: 4, pumps: 4, increment: 14 }));
    assert.deepEqual(ride.turns, [50, -59, 59, -59, 59]);
  });

  test("passes each turning point at rest on its half swing's cosine", (): void => {
    const ride = requireArchetypeFixture(rideSwing(requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 1)), PLACEMENT, RIDE));
    for (let k: number = 0; k < RIDE.halves; ++k) {
      const turn: number = defined(ride.turns[k], `turn ${k}`);
      near(ride.angle(k * ride.half), turn, 1e-9, `turn ${k}`);
      near(ride.angle(k * ride.half + ride.half / 2), (turn + defined(ride.turns[k + 1], `turn ${k + 1}`)) / 2, 1e-9, `half ${k} middle`);
    }
    near(ride.angle(RIDE.halves * ride.half), defined(ride.turns[RIDE.halves], "last turn"), 1e-9, "last turn");
    near(ride.angle(-1), RIDE.start, 1e-12, "held at the start before the ride");
    const h: number = 1e-5;
    near((ride.angle(2 * ride.half + h) - ride.angle(2 * ride.half - h)) / (2 * h), 0, 1e-3, "still at a turning point");
  });

  test("hangs the seat from the pivot and swings it toward +Z for a positive angle", (): void => {
    const swing = requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 2));
    const ride = requireArchetypeFixture(rideSwing(swing, PLACEMENT, RIDE));
    const seat: IAutoMovieTransform = ride.seat(0);
    assert.deepEqual(seat.translation, { x: 0, y: defined(swing.dimensions.pivot, "pivot"), z: 0 });
    const down = AutoMovieEngineQuaternion.rotateVector(seat.rotation, AutoMovieEngineVector3.create(0, -1, 0));
    near(down.z, Math.sin((RIDE.start * Math.PI) / 180), 1e-12, "seat toward +Z");
  });

  test("refuses a pendulum length out of range, naming the length", (): void => {
    const swing = requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 3));
    for (const length of [0, -1, defined(swing.dimensions.pivot, "pivot") - defined(swing.dimensions.clearance, "clearance") + 1.01])
      assert.equal(refusal(rideSwing(swing, PLACEMENT, { ...RIDE, length })).axis, "length", `length ${length}`);
  });

  test("refuses a start of 60 degrees or more either way, naming the start", (): void => {
    const swing = requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 3));
    for (const start of [60, -60, 75]) {
      const error: IAutoMovieArchetypeError = refusal(rideSwing(swing, PLACEMENT, { ...RIDE, start }));
      assert.equal(error.axis, "start");
      assert.equal(error.value, start);
    }
  });

  test("refuses a negative increment or one of 15 degrees or more, naming the increment", (): void => {
    const swing = requireArchetypeFixture(AutoMovieArchetypeSwing.create({}, 3));
    for (const increment of [-1, 15, 20]) {
      const error: IAutoMovieArchetypeError = refusal(rideSwing(swing, PLACEMENT, { ...RIDE, increment }));
      assert.equal(error.axis, "increment");
      assert.equal(error.value, increment);
    }
  });
});
