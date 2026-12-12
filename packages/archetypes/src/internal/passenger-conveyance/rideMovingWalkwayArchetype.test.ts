import type { IAutoMovieErrorFeasible } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { rideMovingWalkwayArchetype } from "./rideMovingWalkwayArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A 1.4 m pallet band with its handrail 0.95 m up.
const WALKWAY = { dimensions: { width: 1.4, handrail: 0.95 } };

const ORIGIN: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

function near(actual: IAutoMovieVector3, x: number, y: number, z: number): void {
  assert.ok(
    Math.max(Math.abs(actual.x - x), Math.abs(actual.y - y), Math.abs(actual.z - z)) <= 1e-12,
    `(${actual.x}, ${actual.y}, ${actual.z}) is not (${x}, ${y}, ${z})`,
  );
}

describe("rideMovingWalkwayArchetype", (): void => {
  test("translates the band along +Z running forward at its speed", (): void => {
    const ride = requireArchetypeFixture(rideMovingWalkwayArchetype(WALKWAY, ORIGIN, { speed: 0.65, direction: "forward" }));
    assert.equal(ride.velocity, 0.65);
    near(ride.belt(0).translation, 0, 0, 0);
    near(ride.belt(4).translation, 0, 0, 2.6);
    assert.deepEqual(ride.belt(4).rotation, { x: 0, y: 0, z: 0, w: 1 });
  });

  test("runs the band along -Z running backward", (): void => {
    const ride = requireArchetypeFixture(rideMovingWalkwayArchetype(WALKWAY, ORIGIN, { speed: 0.5, direction: "backward" }));
    assert.equal(ride.velocity, -0.5);
    near(ride.belt(2).translation, 0, 0, -1);
  });

  test("moves each handrail with the band 0.1 m outside its edge at the handrail height", (): void => {
    const ride = requireArchetypeFixture(rideMovingWalkwayArchetype(WALKWAY, ORIGIN, { speed: 0.5, direction: "forward" }));
    near(ride.handrail("left", 3, 2).translation, 0.8, 0.95, 4);
    near(ride.handrail("right", 3, 2).translation, -0.8, 0.95, 4);
  });

  test("reads the band in the walkway's world placement", (): void => {
    const placement: IAutoMovieTransform = {
      translation: { x: 2, y: 1, z: -3 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    near(requireArchetypeFixture(rideMovingWalkwayArchetype(WALKWAY, placement, { speed: 0.5, direction: "forward" })).belt(2).translation, 2, 1, -2);
  });

  test("admits EN 115-1's 0.75 m/s and refuses a band that stands or runs faster", (): void => {
    requireArchetypeFixture(rideMovingWalkwayArchetype(WALKWAY, ORIGIN, { speed: 0.75, direction: "forward" }));
    for (const speed of [0, -0.2, 0.76]) {
      const result = rideMovingWalkwayArchetype(WALKWAY, ORIGIN, { speed, direction: "forward" });
      assert.equal(result.success, false);
      const error = result.errors[0];
      assert.ok(error);
      assert.equal(error.archetype, "movingWalkway");
      assert.equal(error.axis, "speed");
      assert.equal(error.value, speed);
      const feasible: IAutoMovieErrorFeasible | null = error.feasible;
      assert.ok(feasible?.kind === "range");
      assert.equal(feasible.minimum, 0);
      assert.equal(feasible.maximum, 0.75);
    }
  });
});
