import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { articulatedRideArchetype } from "./articulatedRideArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7));
const PLAN: AutoMovieArchetypeTrajectory.IPlan = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan(CAR.archetype, {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 8 }],
  cruise: 2,
  startSpeed: 2,
  endSpeed: 2,
}));
const TRAVEL: number = ((): number => {
  const travel = CAR.affordance("leftDoor").travel;
  assert.ok(typeof travel === "number" && travel > 0);
  return travel;
})();
/** The left leaf runs open over its whole travel in the ride's 4 s, counting every read. */
function opening(): { calls: number; read: (state: AutoMovieArchetypeTrajectory.IState, t: number) => { leftDoor: number } } {
  const counter = {
    calls: 0,
    read: (_: AutoMovieArchetypeTrajectory.IState, t: number) => {
      counter.calls += 1;
      return { leftDoor: (TRAVEL * t) / 4 };
    },
  };
  return counter;
}

test("reads no articulation for a caller of the placement or the trajectory alone", (): void => {
  const counter = opening();
  const ride = articulatedRideArchetype(CAR, PLAN, counter.read);
  for (const t of [0, 1, 4]) {
    const sample = ride.at(t);
    assert.deepEqual(sample.placement, PLAN.at(t).placement);
    assert.equal(sample.trajectory.distance, PLAN.at(t).distance);
  }
  assert.equal(counter.calls, 0);
});

test("poses the model by the reading at each time, the same as articulating it there", (): void => {
  const counter = opening();
  const ride = articulatedRideArchetype(CAR, PLAN, counter.read);
  for (const t of [0, 2, 4]) {
    const posed = ride.at(t).archetype;
    const expected = requireArchetypeFixture(CAR.articulate({ leftDoor: (TRAVEL * t) / 4 }));
    assert.deepEqual(posed.affordance("leftDoor").frame, expected.affordance("leftDoor").frame, `${t}`);
  }
  assert.ok(counter.calls >= 3);
  assert.notDeepEqual(ride.at(4).archetype.affordance("leftDoor").frame, ride.at(0).archetype.affordance("leftDoor").frame);
});

test("places the model where the options say, and adds their instants", (): void => {
  const raised = (state: AutoMovieArchetypeTrajectory.IState): IAutoMovieTransform => ({
    ...state.placement,
    translation: { ...state.placement.translation, y: 3 },
  });
  const ride = articulatedRideArchetype(CAR, PLAN, opening().read, { placement: raised, instants: [{ time: 1.5, label: "opened" }] });
  assert.equal(ride.at(2).placement.translation.y, 3);
  assert.deepEqual(ride.at(2).trajectory.placement, PLAN.at(2).placement);
  assert.ok(ride.instants.some((instant) => "label" in instant && instant.label === "opened"));
});
