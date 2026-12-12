import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createTransitionRackArchetype } from "./createTransitionRackArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const LEGS: string[] = ["left-front", "left-back", "right-front", "right-back"];

describe("createTransitionRackArchetype", (): void => {
  test("draws the bay's length and the bar top's height across the staged bands", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "transition rack bay length",
          minimum: 1.5,
          maximum: 3,
          source: "staged estimate",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createTransitionRackArchetype({}, s)), "x", ["bar"]).size,
        },
        {
          name: "transition rack bar height",
          minimum: 0.8,
          maximum: 1.3,
          source: "staged estimate",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createTransitionRackArchetype({}, s)), "y", ["bar"]).high,
        },
      ]),
      [],
    );
  });

  test("stands every leg's foot on the floor without sinking into it", (): void => {
    for (const seed of [0, 3, 11]) {
      const rack = requireArchetypeFixture(createTransitionRackArchetype({}, seed));
      for (const leg of LEGS) assert(Math.abs(archetypeExtent(rack, "y", [leg]).low) <= 1e-12, `${seed} ${leg}`);
    }
  });

  test("carries the bar on the legs' tops at both ends", (): void => {
    const rack = requireArchetypeFixture(createTransitionRackArchetype({}, 3));
    const bar = archetypeExtent(rack, "x", ["bar"]);
    for (const [leg, x] of [
      ["left-front", bar.low],
      ["right-back", bar.high],
    ] satisfies [string, number][]) {
      const span = archetypeExtent(rack, "x", [leg]);
      assert(span.low <= x && x <= span.high, leg);
      assert(archetypeExtent(rack, "y", [leg]).high >= archetypeExtent(rack, "y", ["bar"]).low);
    }
  });

  test("hangs bikes on the bar's top surface, as long as the bay", (): void => {
    const rack = requireArchetypeFixture(createTransitionRackArchetype({}, 3));
    const bar = rack.affordance("bar");
    assert(Math.abs(bar.frame.translation.y - archetypeExtent(rack, "y", ["bar"]).high) <= 1e-12);
    assert(bar.width !== undefined && Math.abs(bar.width - archetypeExtent(rack, "x", ["bar"]).size) <= 1e-12);
  });
});
