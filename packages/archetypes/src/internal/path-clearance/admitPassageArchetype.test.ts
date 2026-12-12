import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { admitPassageArchetype } from "./admitPassageArchetype";

const DISC: AutoMovieArchetypePassage.IFootprint = { outline: [{ x: 0, y: 0, z: 0 }], radius: 0.25 };
const MOVING: AutoMovieArchetypePassage.IParticipant = {
  id: "moving",
  plan: archetypeTrajectoryPlan(
    (seconds: number): IAutoMovieVector3 => ({ x: -2 + seconds, y: 0, z: 0 }),
    (): number => 90,
    4,
    1,
  ),
  footprint: DISC,
  margin: 0.125,
};
const RESTING: AutoMovieArchetypePassage.IParticipant = {
  id: "resting",
  plan: archetypeTrajectoryPlan((): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 }), (): number => 0, 4, 0),
  footprint: DISC,
  margin: 0.5,
};

test("refuses the later moving participant's route and names both bodies", (): void => {
  const result = admitPassageArchetype("cross", { participants: [MOVING, RESTING], step: 0.5 });
  assert.equal(result.success, false);
  named(result.errors[0], "participants[1].plan");
});

test("refuses the sole participant's route against a fixed obstacle", (): void => {
  const result = admitPassageArchetype("cross", {
    participants: [MOVING],
    obstacles: [{ id: "resting", footprint: DISC, margin: 0.5 }],
    step: 0.5,
  });
  assert.equal(result.success, false);
  named(result.errors[0], "participants[0].plan");
});

function named(refusal: IAutoMovieArchetypeError | undefined, axis: string): void {
  assert.ok(refusal);
  assert.equal(refusal.domain, "archetype");
  assert.equal(refusal.axis, axis);
  assert.match(refusal.reason, /moving/);
  assert.match(refusal.reason, /resting/);
}
