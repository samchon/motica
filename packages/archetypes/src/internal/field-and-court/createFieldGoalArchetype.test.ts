import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createFieldGoalArchetype } from "./createFieldGoalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createFieldGoalArchetype", (): void => {
  test("builds a football goal by default", (): void => {
    assert.equal(requireArchetypeFixture(createFieldGoalArchetype({}, 1)).name, "football goal");
  });

  test("frames ice hockey and lacrosse goals with round pipe and the rest with square bars", (): void => {
    for (const kind of ["iceHockeyGoal", "lacrosseGoal"] satisfies ("iceHockeyGoal" | "lacrosseGoal")[]) assert.equal(requireArchetypeFixture(createFieldGoalArchetype({ kind }, 1)).affordance("crossbar").symmetry, "round", kind);
    for (const kind of ["footballGoal", "fieldHockeyGoal", "handballGoal"] satisfies ("footballGoal" | "fieldHockeyGoal" | "handballGoal")[]) assert.equal(requireArchetypeFixture(createFieldGoalArchetype({ kind }, 1)).affordance("crossbar").symmetry, "half", kind);
  });

  test("offers no circular rim opening, which only the hoop has", (): void => {
    const goal = requireArchetypeFixture(createFieldGoalArchetype({}, 2));
    assert.equal(goal.affordances.some((affordance) => affordance.kind === "circular-aperture"), false);
  });
});
