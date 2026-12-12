import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IQuadrupedRideClockClock } from "../quadruped-placement/IQuadrupedRideClockClock";
import type { QuadrupedRideClockTimingReader } from "../quadruped-placement/QuadrupedRideClockTimingReader";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { IEquineJumpCandidate } from "./IEquineJumpCandidate";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { IEquineJumpTrial } from "./IEquineJumpTrial";
import type { IEquineObstacleObstacle } from "./IEquineObstacleObstacle";
import type { IEquineObstacleSample } from "./IEquineObstacleSample";
import { leastEquineFlight } from "./leastEquineFlight";

const G: number = 9.80665;

/** A canter along +Z at 5 m/s from the origin. */
const PLAN: AutoMovieArchetypeTrajectory.IPlan = archetypeTrajectoryPlan(
  (seconds: number) => ({ x: 0, y: 0, z: 5 * seconds }),
  () => 0,
  10,
  5,
);

/** Phases read as film seconds. */
const STRIDES: IQuadrupedStridePlanPlan = {
  total: 12,
  strideOf: () => {
    throw new Error("unused");
  },
  phaseAt: (t: number): number => t,
  secondsAt: (phase: number): number => phase,
  landing: () => 0,
  latest: () => 0,
};

const TIMING: QuadrupedRideClockTimingReader = (): ReturnType<QuadrupedRideClockTimingReader> =>
  ({ success: true, value: { stride: 0.6, deviation: 0.05, duty: 0.4 } });
const CLOCK: IQuadrupedRideClockClock = {
  start: 0,
  end: 10,
  movingEnd: 10,
  movingAt: (t: number): number => t,
  filmAt: (t: number): number => t,
  at: PLAN.at,
  timing: {
    walk: TIMING,
    trot: TIMING,
    tolt: TIMING,
    pace: TIMING,
    runningWalk: TIMING,
    rack: TIMING,
    foxTrot: TIMING,
    pasoLlano: TIMING,
    pasoCorto: TIMING,
    canter: TIMING,
    gallop: TIMING,
    passage: TIMING,
    piaffe: TIMING,
    reinBack: TIMING,
  },
};

const UNFLOWN: IEquineJumpTrial = {
  strides: STRIDES,
  clock: CLOCK,
  centre: { x: 0, y: 1, z: 0 },
  sample: () => {
    throw new Error("unused");
  },
};

/** Push 0.1 s, unheld flight 0.1 s, landing stance 0.3 s. */
const CANDIDATE: IEquineJumpCandidate = {
  moved: [
    { limb: "leftHind", index: 1, phase: 0.9 },
    { limb: "rightFore", index: 1, phase: 1.1 },
  ],
  push: 0.9,
  takeoff: 1,
  hold: 1.05,
  landing: 1.1,
  absorb: 1.4,
  approach: 0.5,
  recovery: 2,
};

function ball(id: string, at: IAutoMovieVector3): IAutoMovieModelPart {
  return {
    id,
    name: null,
    material: null,
    attachedBone: null,
    geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
    transform: { translation: at, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  };
}

/** One ball at the centre of mass's height, so the trunk's turn cannot move it. */
function midair(height: number): IEquineObstacleSample {
  return { parts: [ball("ball", { x: 0, y: height, z: 0 })], placement: PLAN.at(1).placement };
}

function request(obstacles: readonly IEquineObstacleObstacle[], end: number = 40): IEquineJumpRequest {
  return { index: 0, start: 0, end, clearance: 0.1, obstacles };
}

/** The centre of mass's rise tau seconds after liftoff on a flight of the given seconds. */
function rise(flight: number, tau: number): number {
  const speed: number = (G * flight * (flight + 0.3)) / (2 * flight + 0.1 + 0.3);
  return speed * (0.1 / 2 + tau) - (G * tau * tau) / 2;
}

describe("leastEquineFlight", (): void => {
  test("keeps the unheld flight when every part already clears", (): void => {
    const seconds = leastEquineFlight(request([{ from: 7.4, to: 7.6, top: 0.5 }]), PLAN, UNFLOWN, CANDIDATE, midair(2.5), { x: 0, y: 2.4, z: 0 }, undefined, 0);
    assert.ok(seconds !== undefined && Math.abs(seconds - 0.1) < 1e-12);
  });

  test("finds the least flight over which the lowest part rises by the clearance", (): void => {
    // The ball's lowest point is 0.9 m; the rail needs 1.1 m, between 0.46 s and 0.54 s after liftoff.
    const need: number = 0.2;
    const seconds = leastEquineFlight(request([{ from: 7.4, to: 7.6, top: 1 }]), PLAN, UNFLOWN, CANDIDATE, midair(1), { x: 0, y: 0.9, z: 0 }, undefined, 0);
    assert.ok(seconds !== undefined && seconds > 0.1);
    for (const tau of [0.46, 0.5, 0.54]) assert.ok(rise(seconds, tau) >= need - 1e-9);
    assert.ok([0.46, 0.54].some((tau: number): boolean => rise(seconds - 1e-6, tau) < need));
    // A higher rail needs a longer flight.
    const higher = leastEquineFlight(request([{ from: 7.4, to: 7.6, top: 1.2 }]), PLAN, UNFLOWN, CANDIDATE, midair(1), { x: 0, y: 0.9, z: 0 }, undefined, 0);
    assert.ok(higher !== undefined && higher > seconds);
  });

  test("lands the leading fore past a gap's far edge by the clearance", (): void => {
    // The fore lands at 5.5 + 0.3 = 5.8 m unheld; the gap ends at 7 m, so the flight carries 1.3 m more at 5 m/s.
    const landed: IEquineObstacleSample = {
      parts: [ball("rightForePastern", { x: -0.2, y: 0.1, z: 0.3 })],
      placement: PLAN.at(1.1).placement,
    };
    const seconds = leastEquineFlight(request([{ from: 6, to: 7, top: 0 }]), PLAN, UNFLOWN, CANDIDATE, midair(2), { x: 0, y: 1.9, z: 0 }, landed, 0);
    assert.ok(seconds !== undefined && Math.abs(seconds - 0.36) < 1e-12);
  });

  test("refuses a part already over the obstacle before the push-off", (): void => {
    // The ball is over 4.0 to 4.2 m from 0.78 s, before the push-off at 0.9 s.
    assert.equal(leastEquineFlight(request([{ from: 4, to: 4.2, top: 0.5 }]), PLAN, UNFLOWN, CANDIDATE, midair(2.5), { x: 0, y: 2.4, z: 0 }, undefined, 0), undefined);
  });

  test("refuses a speed that changes through the jump or a recovery past the leg", (): void => {
    const slowing: AutoMovieArchetypeTrajectory.IPlan = {
      ...PLAN,
      at: (seconds: number): AutoMovieArchetypeTrajectory.IState => ({ ...PLAN.at(seconds), speed: seconds < 0.75 ? 4 : 5 }),
    };
    const rail = [{ from: 7.4, to: 7.6, top: 0.5 }];
    assert.equal(leastEquineFlight(request(rail), slowing, UNFLOWN, CANDIDATE, midair(2.5), { x: 0, y: 2.4, z: 0 }, undefined, 0), undefined);
    // Recovery is 10 m along; a 9 m leg cannot hold it.
    assert.equal(leastEquineFlight(request(rail, 9), PLAN, UNFLOWN, CANDIDATE, midair(2.5), { x: 0, y: 2.4, z: 0 }, undefined, 0), undefined);
  });
});
