import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IJumpFlightFlight } from "./IJumpFlightFlight";
import { prepareJumpFlightSolve } from "./prepareJumpFlightSolve";

const G: number = AutoMovieEngineGravity.STANDARD;
const TAKEOFF: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

test("lands a level flight at the asked apex after twice the rise time", (): void => {
  const flight: IJumpFlightFlight = requireMotionValue(
    prepareJumpFlightSolve(TAKEOFF, 0.45, 0.9, 0)({ x: 0, y: 1, z: 1.2 }),
  );
  // Rising 0.45 m takes sqrt(2·0.45/g); the level flight lasts twice that.
  assert.ok(Math.abs(flight.vy - Math.sqrt(2 * G * 0.45)) <= 1e-12);
  assert.ok(Math.abs(flight.T - 2 * Math.sqrt(0.9 / G)) <= 1e-12);
  assert.ok(Math.abs(flight.launch.z * flight.T - 1.2) <= 1e-12);
  assert.equal(flight.launch.x, 0);
  // A level landing mirrors the take-off's vertical speed.
  assert.ok(Math.abs(flight.land.y + flight.vy) <= 1e-12);
  assert.equal(flight.land.z, flight.launch.z);
});

test("reaches a higher landing on the way down", (): void => {
  const flight: IJumpFlightFlight = requireMotionValue(
    prepareJumpFlightSolve(TAKEOFF, 0.5, 0.9, 0.3)({ x: 0.4, y: 1.3, z: 0 }),
  );
  // The centre's height at T is the landing's: vy·T − g·T²/2 = 0.3.
  assert.ok(Math.abs(flight.vy * flight.T - (G * flight.T ** 2) / 2 - 0.3) <= 1e-12);
  assert.ok(flight.land.y < 0);
});

test("refuses an asked apex at or below the landing's climb", (): void => {
  const solve: ReturnType<typeof prepareJumpFlightSolve> =
    prepareJumpFlightSolve(TAKEOFF, 0.3, 0.9, 0.3);
  const raised: IAutoMovieResult<IJumpFlightFlight, IAutoMovieMotionError, null> =
    solve({ x: 0, y: 1.3, z: 0.5 });
  const climb: IAutoMovieMotionError = readMotionFinding(raised);
  assert.equal(raised.value, null);
  assert.equal(climb.kind, "reach");
  assert.equal(climb.axis, "apex");
  assert.equal(climb.value, 0.3);
  assert.ok(climb.feasible?.kind === "range" && climb.feasible.minimum !== null);
  assert.ok(Math.abs(climb.feasible.minimum - 0.3) <= 1e-12);
  assert.equal(climb.feasible.open, "minimum");
  assert.equal(solve({ x: 0, y: 1.29, z: 0.5 }).success, true);

  const level: IAutoMovieResult<IJumpFlightFlight, IAutoMovieMotionError, null> =
    prepareJumpFlightSolve(TAKEOFF, 0, 0.9, 0)({ x: 0, y: 1, z: 1 });
  const positive: IAutoMovieMotionError = readMotionFinding(level);
  assert.equal(level.value, null);
  assert.equal(positive.kind, "parameter");
  assert.equal(positive.axis, "apex");
  assert.equal(positive.value, 0);
  assert.deepEqual(positive.feasible, {
    kind: "range",
    minimum: 0,
    maximum: null,
    unit: "m",
    open: "minimum",
  });
});

test("defaults the apex to rise with the jump's length and its climb", (): void => {
  // Default: 0.06 hip heights, plus 0.1 m per metre of length, plus the climb.
  const short: IJumpFlightFlight = requireMotionValue(
    prepareJumpFlightSolve(TAKEOFF, undefined, 1, 0)({ x: 0, y: 1, z: 1 }),
  );
  const long: IJumpFlightFlight = requireMotionValue(
    prepareJumpFlightSolve(TAKEOFF, undefined, 1, 0)({ x: 0, y: 1, z: 2 }),
  );
  const up: IJumpFlightFlight = requireMotionValue(
    prepareJumpFlightSolve(TAKEOFF, undefined, 1, 0.2)({ x: 0, y: 1.2, z: 1 }),
  );
  assert.ok(Math.abs(short.apex - 0.16) <= 1e-12);
  assert.ok(Math.abs(long.apex - short.apex - 0.1) <= 1e-12);
  assert.ok(Math.abs(up.apex - short.apex - 0.2) <= 1e-12);
});
