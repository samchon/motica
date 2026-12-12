import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieVector3 } from "@automovie/interface";

import { aimHumanCustodyAngle } from "./aimHumanCustodyAngle";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const G: number = AutoMovieEngineGravity.STANDARD;
const ORIGIN: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

/** The height a drag-free flight from the origin reaches over the target. */
function heightOver(velocity: IAutoMovieVector3, target: IAutoMovieVector3): number {
  const run: number = Math.hypot(target.x - ORIGIN.x, target.z - ORIGIN.z);
  const t: number = run / Math.hypot(velocity.x, velocity.z);
  return ORIGIN.y + velocity.y * t - (G * t * t) / 2;
}

describe("aimHumanCustodyAngle", () => {
  test("flies through the authored point under standard gravity", () => {
    const point: IAutoMovieVector3 = { x: 3, y: 2, z: -4 };
    const velocity: IAutoMovieVector3 = requireMotionValue(
      aimHumanCustodyAngle(ORIGIN, { type: "angle", point, elevation: 50 }),
    );
    assert.ok(Math.abs(heightOver(velocity, point) - point.y) < 1e-9);
  });

  test("flies through a reachable scattered point instead of the authored one", () => {
    const point: IAutoMovieVector3 = { x: 4, y: 1, z: 0 };
    const scattered: IAutoMovieVector3 = { x: 4.5, y: 1, z: 0.5 };
    const velocity: IAutoMovieVector3 = requireMotionValue(
      aimHumanCustodyAngle(ORIGIN, {
        type: "angle",
        point,
        elevation: 45,
        scattered,
      }),
    );
    assert.ok(Math.abs(heightOver(velocity, scattered) - scattered.y) < 1e-9);
    assert.ok(Math.abs(velocity.z / velocity.x - 0.5 / 4.5) < 1e-12);
  });

  test("keeps the nominal flight when the scattered point lies above the elevation", () => {
    const point: IAutoMovieVector3 = { x: 4, y: 1, z: 0 };
    // The line to (1, 3, 0) rises at atan(2), above 45 degrees.
    const velocity: IAutoMovieVector3 = requireMotionValue(
      aimHumanCustodyAngle(ORIGIN, {
        type: "angle",
        point,
        elevation: 45,
        scattered: { x: 1, y: 3, z: 0 },
      }),
    );
    assert.ok(Math.abs(Math.hypot(velocity.x, velocity.y, velocity.z) - Math.sqrt(G * 4)) < 1e-12);
  });

  test("refuses an elevation at or below the line to the point with that line's angle as the bound", () => {
    // The line to (2, 3, 0) rises at 45 degrees.
    const refused: ReturnType<typeof aimHumanCustodyAngle> =
      aimHumanCustodyAngle(ORIGIN, {
        type: "angle",
        point: { x: 2, y: 3, z: 0 },
        elevation: 40,
      });
    assert.ok(!refused.success);
    assert.ok(
      refused.errors.some((error: IAutoMovieMotionError): boolean =>
        error.path === "aim.elevation" &&
        error.value === 40 &&
        error.feasible?.kind === "range" &&
        error.feasible.minimum !== null &&
        Math.abs(error.feasible.minimum - 45) < 1e-12 &&
        error.feasible.maximum === 90,
      ),
    );
  });
});
