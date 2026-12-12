import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createWaterPoloGoalArchetype } from "./createWaterPoloGoalArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** World Aquatics Competition Regulations, Part Six Appendix 4 §20.4.2: the goal 3 m wide inside, its crossbar's underside 0.90 m above the water, posts and bar 0.075 m square. */
const WIDTH: number = 3;
const HEIGHT: number = 0.9;
const BAR: number = 0.075;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createWaterPoloGoalArchetype", (): void => {
  test("leaves the mouth 3 m between the posts and 0.90 m from the water to the bar", (): void => {
    const goal = requireArchetypeFixture(createWaterPoloGoalArchetype({}, 1));
    near(archetypeExtent(goal, "x", ["post-left"]).low - archetypeExtent(goal, "x", ["post-right"]).high, WIDTH, "clear width");
    near(archetypeExtent(goal, "y", ["crossbar"]).low, HEIGHT, "clear height");
    near(archetypeExtent(goal, "y", ["crossbar"]).size, BAR, "bar section");
    const mouth = goal.affordance("mouth");
    assert.equal(mouth.kind, "aperture");
    assert.equal(mouth.width, WIDTH);
    assert.equal(mouth.height, HEIGHT);
  });

  test("keeps the frame's front on the goal line and the pocket behind it", (): void => {
    const goal = requireArchetypeFixture(createWaterPoloGoalArchetype({}, 1));
    near(archetypeExtent(goal, "z", ["post-left", "post-right", "crossbar"]).high, 0, "front on the line");
    const pocket = archetypeExtent(goal, "z", ["rear-stay-left"]);
    assert(pocket.high < -0.3, `pocket ${pocket.high} beyond the 0.30 m minimum`);
  });

  test("floats each post on a float beside it", (): void => {
    const goal = requireArchetypeFixture(createWaterPoloGoalArchetype({}, 1));
    for (const side of ["left", "right"]) {
      const float = archetypeExtent(goal, "y", [`float-${side}`]);
      assert(float.low < 0 && float.high > 0, `${side} float spans the water line`);
    }
  });
});
