import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { HORSE_STANCE } from "../quadruped-anatomy/HORSE_STANCE";
import type { IQuadrupedRideClockClock } from "../quadruped-placement/IQuadrupedRideClockClock";
import type { QuadrupedRideClockTimingReader } from "../quadruped-placement/QuadrupedRideClockTimingReader";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { buildQuadrupedStridePlan } from "./buildQuadrupedStridePlan";
import { createQuadrupedRideClock } from "../quadruped-placement/createQuadrupedRideClock";
import type { IQuadrupedStridePlanPlan } from "./IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanStride } from "./IQuadrupedStridePlanStride";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function gait(phases: Record<AutoMovieArchetypeQuadrupedBody.Limb, number>): AutoMovieArchetypeQuadrupedGait.IGait {
  return {
    rows: [{ speed: 3, stride: 1.5, deviation: 0, stance: 0.5 }],
    phases,
    bob: 0,
    nod: { range: 0, timing: "support" },
    fold: { fore: 0, hind: 0 },
    lift: { fore: 0, hind: 0 },
  };
}

const SPECIES: AutoMovieArchetypeQuadruped.ISpecies = {
  archetype: "analytic",
  stance: HORSE_STANCE,
  foot: "hoof",
  nodding: [],
  table: {
    limbs: [],
    order: ["walk", "trot"],
    gaits: {
      walk: gait({ leftFore: 0, rightFore: 0.5, leftHind: 0.75, rightHind: 0.25 }),
      trot: gait({ leftFore: 0, rightFore: 0.5, leftHind: 0.5, rightHind: 0 }),
    },
    reference: 1,
    hysteresis: 0,
    follow: { fore: 0, hind: 0 },
  },
};

// 12 m straight at an even 3 m/s, four seconds long.
const PLAN: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 12 }],
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
}));

/** A clock with no holds whose every gait strides each `period` seconds at duty one half. */
function clock(period: number): IQuadrupedRideClockClock {
  const timing: QuadrupedRideClockTimingReader = (): ReturnType<QuadrupedRideClockTimingReader> =>
    ({ success: true, value: { stride: period, deviation: 0, duty: 0.5 } });
  return {
    start: 0,
    end: 4,
    movingEnd: 4,
    movingAt: (t: number): number => t,
    filmAt: (t: number): number => t,
    at: PLAN.at,
    timing: {
      walk: timing,
      trot: timing,
      tolt: timing,
      pace: timing,
      runningWalk: timing,
      rack: timing,
      foxTrot: timing,
      pasoLlano: timing,
      pasoCorto: timing,
      canter: timing,
      gallop: timing,
      passage: timing,
      piaffe: timing,
      reinBack: timing,
    },
  };
}

const WALK: IQuadrupedStridePlanStride = { gait: "walk", lead: "left" };

function walking(): IQuadrupedStridePlanStride {
  return WALK;
}

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual}`);
}

describe("buildQuadrupedStridePlan", (): void => {
  test("keeps every finding from the selected clock and ignores unavailable unused gaits", (): void => {
    const ride: IQuadrupedRideClockClock = createQuadrupedRideClock(
      SPECIES,
      { start: { x: 0, z: 0, heading: 0 }, legs: [{ kind: "straight", length: 12 }], cruise: 3 },
      PLAN,
      2,
      1,
    );
    const choice: IQuadrupedStridePlanStride = { gait: "canter", lead: "left" };
    const plan: ReturnType<typeof buildQuadrupedStridePlan> = buildQuadrupedStridePlan(
      SPECIES, ride, (): IQuadrupedStridePlanStride => choice, choice,
    );
    assert.ok(!plan.success);
    assert.equal(plan.value, null);
    assert.deepEqual(plan.errors.map(({ path, value }) => [path, value]), [
      ["$input.tempo", 2],
      ["$input.gait", "canter"],
    ]);
  });

  const steady: IQuadrupedStridePlanPlan = requireArchetypeFixture(buildQuadrupedStridePlan(SPECIES, clock(0.5), walking, WALK));

  test("advances one stride each period and maps phase and film second both ways", (): void => {
    near(steady.total, 8, "total");
    for (const t of [0, 0.3, 1, 2.75, 4]) {
      near(steady.phaseAt(t), 2 * t, `phase at ${t}`);
      near(steady.secondsAt(2 * t), t, `seconds at ${2 * t}`);
    }
  });

  test("lands each hoof at its stride index plus the gait's phase", (): void => {
    for (const [limb, phase] of [["leftFore", 0], ["rightFore", 0.5], ["leftHind", 0.75], ["rightHind", 0.25]] as const)
      near(steady.landing(limb, 3), 3 + phase, limb);
    assert.equal(steady.latest("leftHind", 3.8), 3);
    assert.equal(steady.latest("leftHind", 3.7), 2);
  });

  test("holds the end strides for virtual neighbours", (): void => {
    assert.equal(steady.strideOf(-5).gait, "walk");
    assert.equal(steady.strideOf(1e6).gait, "walk");
  });

  test("lands a moved landing at its phase and refuses one past its neighbours", (): void => {
    const moved: IQuadrupedStridePlanPlan = requireArchetypeFixture(
      buildQuadrupedStridePlan(SPECIES, clock(0.5), walking, WALK, [{ limb: "leftHind", index: 2, phase: 2.9 }]),
    );
    near(moved.landing("leftHind", 2), 2.9, "moved");
    assertArchetypeRefused(
      buildQuadrupedStridePlan(SPECIES, clock(0.5), walking, WALK, [{ limb: "leftHind", index: 2, phase: 3.8 }]),
      {
        axis: "gait.landings[0].phase",
        value: 3.8,
        feasible: { kind: "range", minimum: 1.75, maximum: 3.75, open: "both", unit: "cycles" },
      },
    );
  });

  test("lands rein-back strides on alternating diagonals", (): void => {
    const back: IQuadrupedStridePlanStride = { gait: "walk", lead: "left", reinBack: true };
    const plan: IQuadrupedStridePlanPlan = requireArchetypeFixture(
      buildQuadrupedStridePlan(SPECIES, clock(0.5), (): IQuadrupedStridePlanStride => back, back),
    );
    for (const [limb, phase] of [["leftFore", 0], ["rightFore", 0.5], ["leftHind", 0.5], ["rightHind", 0]] as const)
      near(plan.landing(limb, 2), 2 + phase, limb);
  });

  test("turns the landing pattern at a change of gait by the change's shift", (): void => {
    // walk to trot at equal duties one half: the shift is 0.125 (see shiftQuadrupedGaitChange).
    const plan: IQuadrupedStridePlanPlan = requireArchetypeFixture(buildQuadrupedStridePlan(
      SPECIES,
      clock(0.5),
      (state: AutoMovieArchetypeTrajectory.IState): IQuadrupedStridePlanStride =>
        state.distance >= 6 ? { gait: "trot", lead: "left" } : WALK,
      WALK,
    ));
    let change: number = 0;
    while (plan.strideOf(change).gait === "walk") change++;
    near(plan.landing("leftFore", change - 1), change - 1, "before");
    near(plan.landing("leftFore", change), change + 0.125, "left fore after");
    near(plan.landing("leftHind", change), change + 0.625, "left hind after");
  });

  test("refuses a stride too short for the phase plan's cells", (): void => {
    assertArchetypeRefused(
      buildQuadrupedStridePlan(SPECIES, clock(0.001), walking, WALK),
      { axis: "gait.phasePlan" },
    );
  });
});
