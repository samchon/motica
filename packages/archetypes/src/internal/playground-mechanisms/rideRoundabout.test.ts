import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import { rideRoundabout } from "./rideRoundabout";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const PLACEMENT: IAutoMovieTransform = {
  translation: { x: 1, y: 0, z: 2 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

/** The pusher's driven angle, degrees: 90 t², so 360 degrees a second at second 2. */
function driven(t: number): number {
  return 90 * t * t;
}

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

describe("rideRoundabout", (): void => {
  test("refuses a release at or before the ride's first millisecond", (): void => {
    for (const release of [0, -1, 1e-3])
      assert.equal(rideRoundabout(PLACEMENT, { driven, release }).success, false);
  });

  test("follows the pusher's angle until release, held at its start before the ride", (): void => {
    const ride = requireArchetypeFixture(rideRoundabout(PLACEMENT, { driven, release: 2 }));
    for (const t of [0, 0.5, 1.3, 2]) near(ride.angle(t), driven(t), 0, `second ${t}`);
    near(ride.angle(-1), driven(0), 0, "before the ride");
  });

  test("coasts after release at the angular speed it had, continuing the angle without a jump", (): void => {
    const ride = requireArchetypeFixture(rideRoundabout(PLACEMENT, { driven, release: 2 }));
    near(ride.speed, 360, 0.1, "release speed");
    near(ride.angle(2 + 1e-9), driven(2), 1e-6, "continuous at release");
    for (const t of [2.5, 3, 7]) near(ride.angle(t), driven(2) + ride.speed * (t - 2), 1e-9, `coast at ${t}`);
  });

  test("turns the disc about the spindle at the placement", (): void => {
    const ride = requireArchetypeFixture(rideRoundabout(PLACEMENT, { driven, release: 2 }));
    const disc: IAutoMovieTransform = ride.disc(1);
    assert.deepEqual(disc.translation, PLACEMENT.translation);
    const x = AutoMovieEngineQuaternion.rotateVector(disc.rotation, AutoMovieEngineVector3.create(1, 0, 0));
    const theta: number = (driven(1) * Math.PI) / 180;
    near(x.x, Math.cos(theta), 1e-12, "x after the turn");
    near(x.y, 0, 1e-12, "level");
    near(x.z, -Math.sin(theta), 1e-12, "turned about +Y");
  });
});
