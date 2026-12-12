import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { prepareEquineTuck } from "../equine-footing/prepareEquineTuck";
import { prepareWeightEquineTuck } from "../equine-footing/prepareWeightEquineTuck";
import { HORSE_STANCE } from "../quadruped-anatomy/HORSE_STANCE";
import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import type { IQuadrupedStridePlanPlan } from "./IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanPreparedStride } from "./IQuadrupedStridePlanPreparedStride";
import type { IQuadrupedSwingGoalTrack } from "./IQuadrupedSwingGoalTrack";
import { prepareQuadrupedSwingGoal } from "./prepareQuadrupedSwingGoal";
import { stancesQuadrupedHoofTrack } from "./stancesQuadrupedHoofTrack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

const WALK: AutoMovieArchetypeQuadrupedGait.IGait = {
  rows: [
    { speed: 1, stride: 1, deviation: 0, stance: 0.5 },
    { speed: 4, stride: 3, deviation: 0, stance: 0.5 },
  ],
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.75, rightHind: 0.25 },
  bob: 0,
  nod: { range: 0, timing: "support" },
  fold: { fore: 0.3, hind: 0.4 },
  lift: { fore: 0.2, hind: 0.1 },
};

const SPECIES: AutoMovieArchetypeQuadruped.ISpecies = {
  archetype: "horse",
  stance: HORSE_STANCE,
  foot: "hoof",
  nodding: [],
  table: { limbs: [], order: ["walk"], gaits: { walk: WALK }, reference: 1, hysteresis: 0, follow: { fore: 0, hind: 0 } },
};

// 12 m straight at an even 3 m/s, four seconds long; one stride a second.
const PLAN: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 12 }],
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
}));

const STRIDE: IQuadrupedStridePlanPreparedStride = {
  gait: "walk",
  lead: "left",
  timing: (): AutoMovieArchetypeQuadrupedGait.ITiming => ({ stride: 1, deviation: 0, duty: 0.5 }),
};

/** Every hoof lands at each whole phase, one phase a second. */
const STRIDES: IQuadrupedStridePlanPlan = {
  total: 4,
  strideOf: (): IQuadrupedStridePlanPreparedStride => STRIDE,
  phaseAt: (t: number): number => t,
  secondsAt: (phase: number): number => phase,
  landing: (_limb: AutoMovieArchetypeQuadrupedBody.Limb, index: number): number => index,
  latest: (_limb: AutoMovieArchetypeQuadrupedBody.Limb, phase: number): number => Math.floor(phase),
};

const TRACK: IQuadrupedSwingGoalTrack = {
  species: SPECIES,
  withers: 1,
  strides: STRIDES,
  stance: stancesQuadrupedHoofTrack(PLAN, (phase: number): number => phase),
  departure: undefined,
  worldAnchors: false,
  ground: undefined,
  trial: false,
  flight: undefined,
  takeoff: 0,
  landing: 0,
  shown: PLAN.at,
  liveLean: false,
  tuckWeight: (): number => 0,
};

/** A straight limb whose hoof rests half a metre ahead of the body origin. */
const REST: readonly IAutoMovieVector3[] = [1.2, 0.9, 0.5, 0.2, 0].map((y: number): IAutoMovieVector3 => ({ x: 0.3, y, z: 0.5 }));

const READ = prepareQuadrupedSwingGoal(TRACK, {
  limb: "leftFore",
  rest: REST,
  clear: (point: IAutoMovieVector3): IAutoMovieVector3 => point,
  crossings: undefined,
  goal: (_t, value) => ({ success: true, value }),
  tuck: (goal: IQuadrupedRidePoseGoal): IQuadrupedRidePoseGoal => goal,
});

function read(phase: number): IQuadrupedRidePoseGoal {
  const goal: IQuadrupedRidePoseGoal | null = READ(PLAN.at(phase), phase, phase, (finding) => {
    assert.fail(finding.reason);
  });
  assert(goal !== null);
  return goal;
}

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual}`);
}

describe("prepareQuadrupedSwingGoal", (): void => {
  test("holds a planted hoof still in the world, loaded and unlifted", (): void => {
    // Planted half its 1.5 m travel ahead of its 0.5 m neutral point at touchdown.
    for (const phase of [1, 1.2, 1.4]) {
      const goal: IQuadrupedRidePoseGoal = read(phase);
      near(goal.z + PLAN.at(phase).progress, 3 + 1.25, `world z at ${phase}`);
      assert.deepEqual([goal.lift, goal.fold, goal.load], [0, 0, 1]);
    }
  });

  test("lifts off where the stance left the hoof", (): void => {
    const goal: IQuadrupedRidePoseGoal = read(1.5);
    near(goal.z, -0.25, "z");
    near(goal.lift, 0, "lift");
  });

  test("raises the hoof by the gait's lift and fold at mid-swing, over the neutral point", (): void => {
    const goal: IQuadrupedRidePoseGoal = read(1.75);
    near(goal.z, 0.5, "z");
    near(goal.lift, 0.2, "lift");
    near(goal.fold, 0.3, "fold");
    // At even speed the load is 1 - s (2 - s) with s = sin(pi along): none at mid-swing.
    near(goal.load ?? Number.NaN, 0, "load");
  });

  test("unloads the swinging hoof by the chord weight of its progress", (): void => {
    // A quarter of the way through the swing the hoof carries part of its weight: (1 - s)^2 with 0 < s < 1.
    const goal: IQuadrupedRidePoseGoal = read(1.5 + 0.125);
    const load: number = goal.load ?? Number.NaN;
    assert.ok(load > 0 && load < 1, String(load));
  });

  test("lands where the next stance plants the hoof", (): void => {
    const goal: IQuadrupedRidePoseGoal = read(2);
    near(goal.z, 1.25, "z");
    assert.equal(goal.lift, 0);
  });
});

describe("prepareQuadrupedSwingGoal from a standing start", (): void => {
  /** Roundoff for the two-metre trajectory's quadrature pieces and frame transforms. */
  const TRACK_ROUNDOFF: number = 32 * Number.EPSILON;
  const plan: AutoMovieArchetypeTrajectory.IPlan = readArchetypeOperation(AutoMovieArchetypeTrajectory.timed("hoof", [
    { time: 0, x: 0, z: 0 },
    { time: 2, x: 0, z: 2 },
  ]));
  const stock: AutoMovieArchetypeQuadruped.ISpecies = AutoMovieArchetypeQuadruped.species(requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1)));
  const walk: AutoMovieArchetypeQuadrupedGait.IGait = { ...stock.table.gaits.walk!, lift: { fore: 1 / 8, hind: 1 / 8 } };
  const species: AutoMovieArchetypeQuadruped.ISpecies = { ...stock, table: { ...stock.table, gaits: { ...stock.table.gaits, walk } } };
  const rest: readonly IAutoMovieVector3[] = [
    { x: 1 / 2, y: 1, z: 0 },
    { x: 1 / 2, y: 3 / 4, z: -1 / 8 },
    { x: 1 / 2, y: 1 / 2, z: 1 / 8 },
    { x: 1 / 2, y: 1 / 4, z: 0 },
    { x: 1 / 2, y: 0, z: 0 },
  ];
  const stride: IQuadrupedStridePlanPreparedStride = {
    gait: "walk",
    lead: "left",
    timing: (): AutoMovieArchetypeQuadrupedGait.ITiming => ({ stride: 1, duty: 1 / 2, deviation: 0 }),
  };
  // Standing 2 m across and 3 m along, its first touchdown three eighths of a stride before the start.
  const standing: AutoMovieArchetypeTrajectory.IState = {
    distance: 0,
    progress: 0,
    speed: 0,
    curvature: 0,
    reverse: false,
    placement: { translation: { x: 2, y: 0, z: 3 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
  };
  const phase: number = -3 / 8;
  const strides: IQuadrupedStridePlanPlan = {
    total: 2,
    strideOf: (): IQuadrupedStridePlanPreparedStride => stride,
    phaseAt: (t: number): number => t,
    secondsAt: (at: number): number => at,
    landing: (_limb, index: number): number => phase + index,
    latest: (_limb, at: number): number => Math.floor(at - phase),
  };
  const goal = prepareQuadrupedSwingGoal(
    {
      species,
      withers: stock.table.reference,
      strides,
      stance: stancesQuadrupedHoofTrack(plan, (at: number): number => at),
      departure: standing,
      worldAnchors: true,
      ground: undefined,
      trial: false,
      flight: undefined,
      takeoff: 0,
      landing: 0,
      shown: plan.at,
      liveLean: false,
      tuckWeight: prepareWeightEquineTuck(),
    },
    {
      limb: "leftFore",
      rest,
      clear: (point: IAutoMovieVector3): IAutoMovieVector3 => point,
      crossings: undefined,
      goal: (_t, value) => ({ success: true, value }),
      tuck: prepareEquineTuck(rest),
    },
  );
  function read(t: number): IQuadrupedRidePoseGoal {
    const value: IQuadrupedRidePoseGoal | null = goal(plan.at(t), t, t, (finding) => {
      assert.fail(finding.reason);
    });
    assert(value !== null);
    return value;
  }

  test("holds the standing frame with zero rolling travel for the touchdown before the start", (): void => {
    const first = read(0);
    assert.ok(first.x !== undefined && first.x === 5 / 2 && first.z === 3, JSON.stringify(first));
    assert.equal(first.lift, 0);
    assert.equal(first.load, 1);
  });

  test("releases the standing stance at its remaining eighth of a stride", (): void => {
    const release = read(1 / 8);
    assert.ok(Math.abs(release.z + 1 / 8 - 3) <= TRACK_ROUNDOFF, `${release.z}`);
    assert.equal(release.lift, 0);
    assert.ok(read(1 / 8 + Number.EPSILON).lift > 0);
  });

  test("restores the authored travel at the next ordinary touchdown", (): void => {
    const after = read(5 / 8);
    assert.ok(after.x !== undefined && after.x === 1 / 2, `${after.x}`);
    assert.ok(Math.abs(after.z + 5 / 8 - 7 / 8) <= TRACK_ROUNDOFF, `${after.z}`);
    assert.equal(after.lift, 0);
    assert.equal(after.load, 1);
  });
});
