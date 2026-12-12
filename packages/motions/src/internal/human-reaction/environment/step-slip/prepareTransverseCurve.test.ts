import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareTransverseCurve } from "./prepareTransverseCurve";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";


/** Knots every half second. */
const STEP: number = 0.5;
const ROOT: IAutoMovieVector3 = { x: 0.5, y: 0, z: 0 };
const ENTERED: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

type Native = (t: number) => readonly number[];

/** Hermite intervals of a native path with its velocity and acceleration, all [x, y, z]. */
function intervals(position: Native, velocity: Native, acceleration: Native) {
  return (t: number): IAutoMovieMotionTrajectoryInterval => {
    const start: number = Math.floor(t / STEP) * STEP;
    const end: number = start + STEP;
    return {
      start,
      end,
      startState: [...position(start), ...velocity(start)],
      endState: [...position(end), ...velocity(end)],
      first: [...velocity(start), ...acceleration(start)],
      last: [...velocity(end), ...acceleration(end)],
    };
  };
}

/** The plane's x and z on the world's. */
function world(x: number, z: number): IAutoMovieVector3 {
  return { x, y: 0, z };
}

function read(curve: IAutoMovieMotionHumanPreparedCurve, segment: number, tau: number): IAutoMovieVector3 {
  const axis = (k: number): number => {
    const [c0, c1, c2, c3] = curve.coefficients.slice((segment * 3 + k) * 4, (segment * 3 + k) * 4 + 4);
    return c0! + c1! * tau + c2! * tau ** 2 + c3! * tau ** 3;
  };
  return { x: axis(0), y: axis(1), z: axis(2) };
}

function prepare(position: Native, velocity: Native, tangent: IAutoMovieVector3): ReturnType<typeof prepareTransverseCurve> {
  return prepareTransverseCurve(intervals(position, velocity, (): readonly number[] => [0, 2, 0]), ROOT, 1, ENTERED, tangent, world, 3);
}

function refused(result: ReturnType<typeof prepareTransverseCurve>): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.kind, "base");
  assert.equal(result.errors[0]?.axis, "velocity");
  assert.equal(result.errors[0]?.location?.filmTime, 3);
  assert.deepEqual(result.errors[0]?.location?.point, ROOT);
}

test("carries a planar path's cubic intervals onto the world from the root", () => {
  // x = t, z = t^2 on the plane, which a level tangent keeps as it is.
  const curve: IAutoMovieMotionHumanPreparedCurve = requireMotionValue(prepareTransverseCurve(
    intervals(
      (t) => [t, 0, t * t],
      (t) => [1, 0, 2 * t],
      () => [0, 0, 2],
    ),
    ROOT,
    1,
    ENTERED,
    { x: 0, y: 0, z: 1 },
    world,
    3,
  ));
  assert.deepEqual([curve.times, curve.width, curve.degree], [[0, 0.5, 1], 3, 3]);
  for (const [segment, t0] of [
    [0, 0],
    [1, 0.5],
  ])
    for (const tau of [0, 0.2, 0.5]) {
      const p: IAutoMovieVector3 = read(curve, segment, tau);
      const t: number = t0 + tau;
      assert.ok(
        Math.abs(p.x - (0.5 + t)) < 1e-12 && p.y === 0 && Math.abs(p.z - t * t) < 1e-12,
        `segment ${segment} tau ${tau}`,
      );
    }
});

test("turns the native normal and slope axes by the slope's tangent", () => {
  // A tangent along +Y carries native y onto the plane's z and native z onto
  // its normal; the same path is planar under it and leaves a level plane.
  const position: Native = (t) => [t, t * t, 0];
  const velocity: Native = (t) => [1, 2 * t, 0];
  const curve: IAutoMovieMotionHumanPreparedCurve = requireMotionValue(prepare(position, velocity, { x: 0, y: 1, z: 0 }));
  assert.ok(Math.abs(read(curve, 1, 0.25).z - 0.5625) < 1e-12);
  refused(prepare(position, velocity, { x: 0, y: 0, z: 1 }));
});

test("refuses an interval whose stated velocity disagrees with its path beyond the film's refinement", () => {
  refused(prepare(
    (t: number): readonly number[] => [t, t * t, 0],
    (t: number): readonly number[] => [1.01, 2 * t, 0],
    { x: 0, y: 1, z: 0 },
  ));
});
