import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IQuadrupedRideClockClock } from "../quadruped-placement/IQuadrupedRideClockClock";
import type { QuadrupedRideClockTimingReader } from "../quadruped-placement/QuadrupedRideClockTimingReader";
import type { IQuadrupedStridePlanMoved } from "../quadruped-gait/IQuadrupedStridePlanMoved";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import { EQUINE_JUMP_LONGEST } from "./EQUINE_JUMP_LONGEST";
import { flownEquineJump } from "./flownEquineJump";
import type { IEquineJumpCandidate } from "./IEquineJumpCandidate";
import type { IEquineJumpFlight } from "./IEquineJumpFlight";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { IEquineJumpSpot } from "./IEquineJumpSpot";
import type { IEquineJumpTrial } from "./IEquineJumpTrial";
import type { IEquineObstacleObstacle } from "./IEquineObstacleObstacle";
import type { PrepareEquineJumpTrial } from "./PrepareEquineJumpTrial";
import { leastEquineFlight } from "./leastEquineFlight";
import { spotEquineTakeoff } from "./spotEquineTakeoff";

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

/** One 0.1 m ball carried at a fixed height on the root, so every trial body is the same. */
function ball(height: number): IAutoMovieModelPart {
  return {
    id: "ball",
    name: null,
    material: null,
    attachedBone: null,
    geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
    transform: { translation: { x: 0, y: height, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  };
}

/** The trial assembly of a body whose ball rides at a height, recording the flights it is asked for. */
interface ISpottedTrials {
  calls: (IEquineJumpFlight | undefined)[];
  trial: PrepareEquineJumpTrial;
}

function trials(height: number): ISpottedTrials {
  const calls: (IEquineJumpFlight | undefined)[] = [];
  return {
    calls,
    trial: (_moved: readonly IQuadrupedStridePlanMoved[], flight: IEquineJumpFlight | undefined): ReturnType<PrepareEquineJumpTrial> => {
      calls.push(flight);
      return {
        success: true,
        value: {
          strides: STRIDES,
          clock: CLOCK,
          centre: { x: 0, y: height - 0.1, z: 0 },
          sample: (seconds: number) => ({ parts: [ball(height)], placement: PLAN.at(seconds).placement }),
        },
      };
    },
  };
}

function request(obstacles: readonly IEquineObstacleObstacle[]): IEquineJumpRequest {
  return { index: 0, start: 0, end: 40, clearance: 0.1, obstacles };
}

describe("spotEquineTakeoff", (): void => {
  test("refuses a takeoff at or past the first obstacle without trying a flight", (): void => {
    // The takeoff is 5 m along; the rail starts at 4 m.
    const { calls, trial } = trials(2.5);
    assert.equal(requireArchetypeFixture(spotEquineTakeoff(request([{ from: 4, to: 4.2, top: 0.5 }]), PLAN, trial, CANDIDATE, "canter")), undefined);
    assert.deepEqual(calls, [undefined]);
  });

  test("measures the body midway through the longest nominal flight", (): void => {
    const { calls, trial } = trials(2.5);
    requireArchetypeFixture(spotEquineTakeoff(request([{ from: 7.4, to: 7.6, top: 0.5 }]), PLAN, trial, CANDIDATE, "canter"));
    assert.deepEqual(calls.slice(0, 2), [undefined, flownEquineJump(STRIDES, CANDIDATE, EQUINE_JUMP_LONGEST)]);
  });

  test("keeps the unheld flight when the body already clears", (): void => {
    const { trial } = trials(2.5);
    const spot: IEquineJumpSpot | undefined = requireArchetypeFixture(
      spotEquineTakeoff(request([{ from: 7.4, to: 7.6, top: 0.5 }]), PLAN, trial, CANDIDATE, "canter"),
    );
    assert.ok(spot !== undefined);
    assert.ok(Math.abs(spot.seconds - 0.1) < 1e-9);
    assert.ok(Math.abs(spot.flight.hold.duration) < 1e-9);
    assert.deepEqual(spot.flight.moved, CANDIDATE.moved);
  });

  test("chooses a flight no longer than the unadjusted takeoff's when the body must rise", (): void => {
    const { trial } = trials(1);
    const rail: IEquineObstacleObstacle[] = [{ from: 7.4, to: 7.6, top: 1 }];
    const spot: IEquineJumpSpot | undefined = requireArchetypeFixture(spotEquineTakeoff(request(rail), PLAN, trial, CANDIDATE, "canter"));
    const nominal: IEquineJumpFlight = flownEquineJump(STRIDES, CANDIDATE, EQUINE_JUMP_LONGEST);
    const unflown: IEquineJumpTrial = requireArchetypeFixture(trial([], undefined));
    const unadjusted = leastEquineFlight(request(rail), PLAN, unflown, CANDIDATE, unflown.sample(nominal.hold.start + nominal.hold.duration / 2), unflown.centre, undefined, 0);
    assert.ok(spot !== undefined && unadjusted !== undefined);
    assert.ok(spot.seconds > 0.1);
    assert.ok(spot.seconds <= unadjusted + 1e-12);
    assert.ok(Math.abs(spot.flight.hold.duration - (spot.seconds - 0.1)) < 1e-9);
  });
});
