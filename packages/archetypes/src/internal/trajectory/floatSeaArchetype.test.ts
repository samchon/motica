import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { alongRideArchetype } from "./alongRideArchetype";
import { floatSeaArchetype } from "./floatSeaArchetype";
import { ofSeaArchetype } from "./ofSeaArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7));
const RIDE = alongRideArchetype(
  CAR,
  readArchetypeOperation(AutoMovieArchetypeTrajectory.plan(CAR.archetype, {
    start: { x: 1, z: 2, heading: 30 },
    legs: [{ kind: "straight", length: 20 }],
    cruise: 4,
    startSpeed: 4,
    endSpeed: 4,
  })),
  undefined,
  [{ time: 2, label: "mark" }],
);
const SEA = requireArchetypeFixture(ofSeaArchetype({ height: 1.5, seed: 24 }));
const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

test("keeps the ride's plan, length and instants", (): void => {
  const floated = floatSeaArchetype(RIDE, SEA);
  assert.equal(floated.plan, RIDE.plan);
  assert.equal(floated.duration, RIDE.duration);
  assert.equal(floated.instants, RIDE.instants);
});

test("moves the hull only up and down over its course, its state and contacts following the float", (): void => {
  const floated = floatSeaArchetype(RIDE, SEA);
  let heaved: boolean = false;
  for (const t of [0, 0.7, 2, 3.3, RIDE.duration]) {
    const level = RIDE.at(t);
    const sample = floated.at(t);
    close(sample.placement.translation.x, level.placement.translation.x, `x at ${t}`);
    close(sample.placement.translation.z, level.placement.translation.z, `z at ${t}`);
    heaved ||= sample.placement.translation.y !== level.placement.translation.y;
    assert.deepEqual(sample.trajectory.placement, sample.placement, `state at ${t}`);
    assert.equal(sample.trajectory.distance, level.trajectory.distance, `distance at ${t}`);
    const floor = floated.frame("floor", t);
    const at = AutoMovieArchetypeFrame.point(sample.placement, CAR.affordance("floor").frame.translation);
    close(floor.translation.x, at.x, `floor x at ${t}`);
    close(floor.translation.y, at.y, `floor y at ${t}`);
    close(floor.translation.z, at.z, `floor z at ${t}`);
  }
  assert.ok(heaved, "a 1.5 m sea heaves the hull somewhere on its course");
});
