import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IQuadrupedRideClockClock } from "../quadruped-placement/IQuadrupedRideClockClock";
import type { QuadrupedRideClockTimingReader } from "../quadruped-placement/QuadrupedRideClockTimingReader";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanPreparedStride } from "../quadruped-gait/IQuadrupedStridePlanPreparedStride";
import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { IEquineJumpCandidate } from "./IEquineJumpCandidate";
import type { IEquineJumpFlight } from "./IEquineJumpFlight";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { PrepareEquineJumpTrial } from "./PrepareEquineJumpTrial";
import { planEquineJump } from "./planEquineJump";
import { takeoffEquineJump } from "./takeoffEquineJump";

/** A canter along +Z at 5 m/s from the origin. */
const PLAN: AutoMovieArchetypeTrajectory.IPlan = archetypeTrajectoryPlan(
  (seconds: number) => ({ x: 0, y: 0, z: 5 * seconds }),
  () => 0,
  10,
  5,
);

const TIMING: AutoMovieArchetypeQuadrupedGait.ITiming = { stride: 0.6, deviation: 0.05, duty: 0.4, hindDuty: 0.35 };
const READ: QuadrupedRideClockTimingReader = (): ReturnType<QuadrupedRideClockTimingReader> =>
  ({ success: true, value: TIMING });
const CLOCK: IQuadrupedRideClockClock = {
  start: 0,
  end: 10,
  movingEnd: 10,
  movingAt: (t: number): number => t,
  filmAt: (t: number): number => t,
  at: PLAN.at,
  timing: {
    walk: READ,
    trot: READ,
    tolt: READ,
    pace: READ,
    runningWalk: READ,
    rack: READ,
    foxTrot: READ,
    pasoLlano: READ,
    pasoCorto: READ,
    canter: READ,
    gallop: READ,
    passage: READ,
    piaffe: READ,
    reinBack: READ,
  },
};

/** A left-lead canter: trailing right hind, then the left-hind and right-fore diagonal, then the leading left fore. */
const LEFT: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, number>> = { rightHind: 0, leftHind: 0.25, rightFore: 0.25, leftFore: 0.5 };

/** Ten 0.6 s strides, each limb landing once per stride at its offset, every stride as `strideOf` names. */
function strides(strideOf: (index: number) => IQuadrupedStridePlanPreparedStride): IQuadrupedStridePlanPlan {
  return {
    total: 10,
    strideOf,
    phaseAt: (t: number): number => t / 0.6,
    secondsAt: (phase: number): number => phase * 0.6,
    landing: (limb: AutoMovieArchetypeQuadrupedBody.Limb, index: number): number => index + LEFT[limb],
    latest: (limb: AutoMovieArchetypeQuadrupedBody.Limb, phase: number): number => Math.floor(phase - LEFT[limb]),
  };
}

const CANTER: IQuadrupedStridePlanPlan = strides(() => ({ gait: "canter", lead: "left", timing: () => TIMING }));

/** One 0.1 m ball carried 1 m up on the root: its lowest point is 0.9 m. */
const BALL: IAutoMovieModelPart = {
  id: "ball",
  name: null,
  material: null,
  attachedBone: null,
  geometry: { type: "primitive", shape: { type: "sphere", radius: 0.1 } },
  transform: { translation: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
};

function trial(plan: IQuadrupedStridePlanPlan): PrepareEquineJumpTrial {
  return (): ReturnType<PrepareEquineJumpTrial> => ({
    success: true,
    value: {
      strides: plan,
      clock: CLOCK,
      centre: { x: 0, y: 0.9, z: 0 },
      sample: (seconds: number) => ({ parts: [BALL], placement: PLAN.at(seconds).placement }),
    },
  });
}

/** A 1 m rail 20 m along a 40 m leg. */
const REQUEST: IEquineJumpRequest = { index: 2, start: 0, end: 40, clearance: 0.1, obstacles: [{ from: 20, to: 20.2, top: 1 }] };

describe("planEquineJump", (): void => {
  test("takes off from one of the leg's canter strides before the rail, holding a flight", (): void => {
    const flight: IEquineJumpFlight = requireArchetypeFixture(planEquineJump("Horse", REQUEST, PLAN, trial(CANTER)));
    assert.ok(flight.hold.duration > 0);
    assert.ok(PLAN.at(CANTER.secondsAt(flight.takeoff)).distance < 20);
    const candidates: IEquineJumpCandidate[] = [];
    for (let n = 1; n + 2 <= CANTER.total; n++) {
      const candidate: IEquineJumpCandidate | undefined = takeoffEquineJump(CANTER, n, CANTER.strideOf(n));
      if (candidate !== undefined) candidates.push(candidate);
    }
    assert.ok(candidates.some((candidate: IEquineJumpCandidate): boolean => candidate.takeoff === flight.takeoff && candidate.landing === flight.landing));
  });

  test("refuses a leg with no leaded stride to take off from", (): void => {
    const walk: IQuadrupedStridePlanPlan = strides(() => ({ gait: "walk", lead: "left", timing: () => TIMING }));
    assertArchetypeRefused(planEquineJump("Horse", REQUEST, PLAN, trial(walk)), { axis: "legs[2].equineFootwork" });
  });

  test("refuses a leg whose lead changes every stride", (): void => {
    const changing: IQuadrupedStridePlanPlan = strides((index: number) => ({ gait: "canter", lead: index % 2 === 0 ? "left" : "right", timing: () => TIMING }));
    assertArchetypeRefused(planEquineJump("Horse", REQUEST, PLAN, trial(changing)), { axis: "legs[2].equineFootwork" });
  });

  test("refuses a rail every takeoff clears without a flight", (): void => {
    // The ball's lowest point is 0.9 m and the rail 0.5 m: no candidate needs a hold.
    assertArchetypeRefused(planEquineJump("Horse", { ...REQUEST, obstacles: [{ from: 20, to: 20.2, top: 0.5 }] }, PLAN, trial(CANTER)), { axis: "legs[2].equineFootwork" });
  });
});
