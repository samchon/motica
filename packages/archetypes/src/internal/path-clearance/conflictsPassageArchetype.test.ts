import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { conflictsPassageArchetype } from "./conflictsPassageArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 32 * Number.EPSILON;
// A half-second bracket bisected forty times, plus coordinate rounding.
const EDGE: number = 0.5 * 2 ** -40 + ROUNDING;
const DISC: AutoMovieArchetypePassage.IFootprint = { outline: [{ x: 0, y: 0, z: 0 }], radius: 0.25 };
const MOVING: AutoMovieArchetypePassage.IParticipant = {
  id: "moving",
  plan: linear({ x: -2, y: 0, z: 0 }, 1),
  footprint: DISC,
  margin: 0.125,
};
const RESTING: AutoMovieArchetypePassage.IParticipant = {
  id: "resting",
  plan: linear({ x: 0, y: 0, z: 0 }, 0),
  footprint: DISC,
  margin: 0.5,
};

test("reports a crossing as one interval at the greater margin", (): void => {
  // Two 0.25 m discs need 1 m between centres, so the 1 m/s pass conflicts from 1 s to 3 s.
  const found: AutoMovieArchetypePassage.IConflict[] = requireArchetypeFixture(conflictsPassageArchetype("cross", {
    participants: [MOVING, RESTING],
    step: 0.5,
  }));
  assert.equal(found.length, 1);
  const [hit] = found;
  assert.ok(hit);
  assert.equal(hit.subject, "moving");
  assert.equal(hit.other, "resting");
  assert.equal(hit.required, 0.5);
  assert.ok(Math.abs(hit.from - 1) <= EDGE, `from ${hit.from}`);
  assert.ok(Math.abs(hit.to - 3) <= EDGE, `to ${hit.to}`);
  assert.ok(Math.abs(hit.clearance + 0.5) <= ROUNDING, `clearance ${hit.clearance}`);
});

test("admits a parallel pass at exactly the required clearance", (): void => {
  const offset: AutoMovieArchetypePassage.IParticipant = { ...MOVING, plan: linear({ x: -2, y: 0, z: 1 }, 1) };
  assert.deepEqual(requireArchetypeFixture(conflictsPassageArchetype("cross", { participants: [offset, RESTING], step: 0.5 })), []);
});

test("orders fixed obstacle conflicts by time", (): void => {
  const found: AutoMovieArchetypePassage.IConflict[] = requireArchetypeFixture(conflictsPassageArchetype("cross", {
    participants: [MOVING],
    obstacles: [
      { id: "further", footprint: { ...DISC, outline: [{ x: 1, y: 0, z: 0 }] }, margin: 0.5 },
      { id: "nearer", footprint: { ...DISC, outline: [{ x: -1, y: 0, z: 0 }] }, margin: 0.5 },
    ],
    step: 0.5,
  }));
  assert.deepEqual(
    found.map((conflict: AutoMovieArchetypePassage.IConflict): string => conflict.other),
    ["nearer", "further"],
  );
});

/**
 * A four-second run along +X at a constant speed, heading 90 degrees.
 */
function linear(origin: IAutoMovieVector3, speed: number): AutoMovieArchetypeTrajectory.IPlan {
  return archetypeTrajectoryPlan(
    (seconds: number): IAutoMovieVector3 => ({ ...origin, x: origin.x + speed * seconds }),
    (): number => 90,
    4,
    speed,
  );
}
