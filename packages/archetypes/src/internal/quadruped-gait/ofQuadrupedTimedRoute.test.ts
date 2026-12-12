import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { HORSE_STANCE } from "../quadruped-anatomy/HORSE_STANCE";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { planArchetypeTrajectoryTimed } from "../trajectory/planArchetypeTrajectoryTimed";
import type { IQuadrupedTimedRouteRoute } from "./IQuadrupedTimedRouteRoute";
import { ofQuadrupedTimedRoute } from "./ofQuadrupedTimedRoute";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const WALK: AutoMovieArchetypeQuadrupedGait.IGait = {
  rows: [
    { speed: 1, stride: 1, deviation: 0, stance: 0.6 },
    { speed: 3, stride: 1.5, deviation: 0, stance: 0.6 },
  ],
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.75, rightHind: 0.25 },
  bob: 0,
  nod: { range: 0, timing: "support" },
  fold: { fore: 0, hind: 0 },
  lift: { fore: 0, hind: 0 },
};

const SPECIES: AutoMovieArchetypeQuadruped.ISpecies = {
  archetype: "horse",
  stance: HORSE_STANCE,
  foot: "hoof",
  nodding: [],
  table: { limbs: [], order: ["walk"], gaits: { walk: WALK }, reference: 1, hysteresis: 0, follow: { fore: 0, hind: 0 } },
};

const AUTHORED: AutoMovieArchetypeQuadruped.IRideTrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [
    { kind: "straight", length: 6 },
    { kind: "straight", length: 6, gait: "trot" },
  ],
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
};

describe("ofQuadrupedTimedRoute", (): void => {
  test("plans an authored trajectory of legs as given, with no holds", (): void => {
    const route: IQuadrupedTimedRouteRoute = requireArchetypeFixture(ofQuadrupedTimedRoute(SPECIES, AUTHORED, 1));
    assert.equal(route.trajectory, AUTHORED);
    assert.equal(route.plan.length, requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", AUTHORED)).length);
    assert.deepEqual(route.holds, []);
  });

  test("names every leg naming no gait with the ride's fixed gait", (): void => {
    const route: IQuadrupedTimedRouteRoute = requireArchetypeFixture(ofQuadrupedTimedRoute(SPECIES, AUTHORED, 1, "walk"));
    assert.deepEqual(route.trajectory.legs.map((leg) => leg.gait), ["walk", "trot"]);
  });

  test("rides a planned trajectory of legs on one straight leg at its peak", (): void => {
    const plan: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", AUTHORED));
    const route: IQuadrupedTimedRouteRoute = requireArchetypeFixture(ofQuadrupedTimedRoute(SPECIES, plan, 1));
    assert.equal(route.plan, plan);
    assert.deepEqual(route.trajectory.legs, [{ kind: "straight", length: plan.length }]);
    assert.equal(route.trajectory.cruise, plan.peak);
    assert.equal(route.trajectory.startFromStanding, undefined);
    assert.deepEqual(route.holds, []);
  });

  test("names a cued plan's legs at its cues", (): void => {
    const plan: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", { ...AUTHORED, legs: [{ kind: "straight", length: 12 }] }));
    const route: IQuadrupedTimedRouteRoute = requireArchetypeFixture(ofQuadrupedTimedRoute(SPECIES, { kind: "cued", plan, cues: [{ from: 1, to: 2, gait: "trot" }] }, 1));
    assert.deepEqual(route.trajectory.legs.map((leg) => leg.gait), [undefined, "trot", undefined]);
  });

  test("holds the hoof clock over a timed plan's halt and names its stop and departure", (): void => {
    // 4 m in two seconds, a second's halt, then 4 m more.
    const plan: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryTimed("horse", [
      { time: 0, x: 0, z: 0 },
      { time: 2, x: 0, z: 4 },
      { time: 3, x: 0, z: 4 },
      { time: 5, x: 0, z: 8 },
    ]));
    const route: IQuadrupedTimedRouteRoute = requireArchetypeFixture(ofQuadrupedTimedRoute(SPECIES, plan, 1));
    assert.deepEqual(route.holds, [{ start: 2, duration: 1 }]);
    const labels: string[] = route.plan.instants.map((instant) => instant.label);
    assert.ok(labels.includes("stop1") && labels.includes("depart2"), labels.join());
    assert.deepEqual(route.plan.legSpans, [{ from: 0, span: plan.length, fastest: plan.peak }]);
    assert.ok(route.trajectory.acceleration !== undefined && route.trajectory.acceleration > 0);
  });
});
