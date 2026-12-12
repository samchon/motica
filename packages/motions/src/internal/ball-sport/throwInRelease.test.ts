import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionClock, IAutoMovieVector3 } from "@automovie/interface";

import { motionClock } from "../phase-clock/motionClock";
import { throwInRelease } from "./throwInRelease";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("throwInRelease", () => {
  const clock: IAutoMovieMotionClock = motionClock(2, [{ name: "stroke", time: 1.2 }]);
  const releasePoint: IAutoMovieVector3 = { x: 0, y: 1.9, z: 0 };

  test("returns undefined without a prop and solves 45-degree ballistic velocity and bilateral grips when aimed", (): void => {
    assert.equal(
      requireMotionValue(throwInRelease({ kind: "throwIn" }, clock, releasePoint, 45)),
      undefined,
    );

    const target: IAutoMovieVector3 = { x: 0, y: 1.9, z: 8 };
    const result: ReturnType<typeof throwInRelease>["value"] = requireMotionValue(throwInRelease(
      { kind: "throwIn", prop: "ball", at: target },
      clock,
      releasePoint,
      45,
    ));
    assert.ok(result !== undefined && result !== null);
    assert.deepEqual(
      result.contacts.map((c) => [c.part, c.kind, c.start, c.end]),
      [
        ["leftHand", "grip", 0, 0.6],
        ["rightHand", "grip", 0, 0.6],
      ],
    );
    assert.equal(result.launches.length, 1);
    const launch = result.launches[0]!;
    assert.equal(launch.prop, "ball");
    assert.equal(launch.time, 1.2);
    // Level range R = 8 m at 45 deg satisfies v^2 / g = R, with vy = vz = sqrt(g * R / 2).
    const component: number = Math.sqrt((AutoMovieEngineGravity.STANDARD * 8) / 2);
    assert.ok(Math.abs(launch.velocity.x) <= 1e-9);
    assert.ok(Math.abs(launch.velocity.y - component) <= 1e-6);
    assert.ok(Math.abs(launch.velocity.z - component) <= 1e-6);
  });

  test("passes the target the authored flight time after the release", (): void => {
    const target: IAutoMovieVector3 = { x: 1, y: 1.6, z: 7 };
    const time: number = 0.9;
    const result: ReturnType<typeof throwInRelease>["value"] = requireMotionValue(throwInRelease(
      { kind: "throwIn", prop: "ball", at: target, flightDuration: time },
      clock,
      releasePoint,
      30,
    ));
    assert.ok(result !== undefined && result !== null);
    const { velocity } = result.launches[0]!;
    // Under gravity alone the ball stands at p + v t - g t^2 / 2 at time t.
    const g: number = AutoMovieEngineGravity.STANDARD;
    assert.ok(Math.abs(releasePoint.x + velocity.x * time - target.x) <= 1e-9);
    assert.ok(
      Math.abs(releasePoint.y + velocity.y * time - (g * time * time) / 2 - target.y) <= 1e-9,
    );
    assert.ok(Math.abs(releasePoint.z + velocity.z * time - target.z) <= 1e-9);
    const failure: ReturnType<typeof throwInRelease> = throwInRelease(
      { kind: "throwIn", prop: "ball", at: target, flightDuration: 0 },
      clock, releasePoint, 30,
    );
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(failure);
    assert.deepEqual([finding.kind, finding.axis, failure.value], ["parameter", "flightDuration", null]);
  });

  test("refuses a missing target or a point above the launch angle", (): void => {
    const missing: ReturnType<typeof throwInRelease> = throwInRelease({ kind: "throwIn", prop: "ball" }, clock, releasePoint, 30);
    const missingFinding: ReturnType<typeof readMotionFinding> = readMotionFinding(missing);
    assert.deepEqual([missingFinding.kind, missingFinding.axis, missing.value], ["parameter", "at", null]);
    const unreachable: ReturnType<typeof throwInRelease> = throwInRelease({
      kind: "throwIn", prop: "ball", at: { x: 0, y: 10, z: 1 },
    }, clock, releasePoint, 30, 4);
    const unreachableFinding: ReturnType<typeof readMotionFinding> = readMotionFinding(unreachable);
    assert.deepEqual([unreachableFinding.kind, unreachableFinding.axis, unreachable.value], ["reach", "at", null]);
    assert.equal(unreachableFinding.location?.filmTime, 5.2);
    assert.deepEqual(unreachableFinding.location?.point, releasePoint);
  });
});
