import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { rideEscalatorArchetype } from "./rideEscalatorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A 30 degree incline on 2 m and 3 m radii with two-step combs, running at 0.5 m/s, a 1 m band with its handrail 1 m up.
const ESCALATOR = {
  dimensions: {
    rise: 7 - (5 * Math.sqrt(3)) / 2,
    incline: 30,
    lowerRadius: 2,
    upperRadius: 3,
    level: 2,
    speed: 0.5,
    handrail: 1,
    width: 1,
  },
};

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

describe("rideEscalatorArchetype", (): void => {
  test("carries a tread up the step band at the rated speed and keeps it level", (): void => {
    const up = requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, ORIGIN, "up"));
    assert.equal(up.direction, "up");
    // 0.8 s at 0.5 m/s moves the tread named at station 0 to station 0.4 on the lower comb.
    const tread: IAutoMovieTransform = up.tread(0, 0.8);
    near(tread.translation, 0, 0, 0.4);
    assert.deepEqual(tread.rotation, { x: 0, y: 0, z: 0, w: 1 });
    // On the lower transition: 0.1 m of arc on the 2 m radius past the comb at 0.8 m.
    near(up.tread(0.4, 1).translation, 0, 2 * (1 - Math.cos(0.05)), 0.8 + 2 * Math.sin(0.05));
  });

  test("runs a tread back toward the lower comb when running down", (): void => {
    const down = requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, ORIGIN, "down"));
    near(down.tread(0.8, 0.8).translation, 0, 0, 0.4);
  });

  test("translates the inclined flight along the 30 degree incline at the rated speed", (): void => {
    // 2 s at 0.5 m/s is 1 m along the incline.
    near(requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, ORIGIN, "up")).flight(2).translation, 0, 0.5, Math.sqrt(3) / 2);
    near(requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, ORIGIN, "down")).flight(2).translation, 0, -0.5, -Math.sqrt(3) / 2);
  });

  test("holds each handrail 0.1 m outside the band's edge, the handrail height above the tread under it", (): void => {
    const up = requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, ORIGIN, "up"));
    near(up.handrail("left", 0, 0.8).translation, 0.6, 1, 0.4);
    near(up.handrail("right", 0, 0.8).translation, -0.6, 1, 0.4);
  });

  test("reads every frame in the escalator's world placement", (): void => {
    // Turned a quarter about +Y and set 10 m along X: the escalator's +Z runs along world +X.
    const placement: IAutoMovieTransform = {
      translation: { x: 10, y: 0, z: 5 },
      rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const tread: IAutoMovieTransform = requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, placement, "up")).tread(0, 0.8);
    near(tread.translation, 10.4, 0, 5);
    const { rotation } = tread;
    assert.ok(
      Math.abs(rotation.x) <= 1e-12 &&
        Math.abs(rotation.y - Math.SQRT1_2) <= 1e-12 &&
        Math.abs(rotation.z) <= 1e-12 &&
        Math.abs(rotation.w - Math.SQRT1_2) <= 1e-12,
      "the tread keeps the placement's heading",
    );
  });

  test("states the step band it rides", (): void => {
    const { profile } = requireArchetypeFixture(rideEscalatorArchetype(ESCALATOR, ORIGIN, "up"));
    assert.ok(Math.abs(profile.straight - 4) <= 1e-12, `${profile.straight}`);
    assert.equal(profile.speed, 0.5);
  });
});
