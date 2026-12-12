import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createStilt } from "./createStilt";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createStilt", (): void => {
  test("raises the foot platform to the drawn height on a pole from the floor", (): void => {
    const stilt = requireArchetypeFixture(createStilt({ height: 0.8, length: 0.26 }, 1));
    near(archetypeExtent(stilt, "y", ["pole"]).low, 0, "pole tip on the floor");
    near(archetypeExtent(stilt, "y", ["platform"]).high, 0.8, "platform top");
    near(archetypeExtent(stilt, "y", ["pole"]).high, archetypeExtent(stilt, "y", ["platform"]).low, "pole up to the platform");
    near(archetypeExtent(stilt, "z", ["platform"]).size, 0.26, "platform a shoe long");
  });

  test("stands the foot on the platform's top and the tip on the floor", (): void => {
    const stilt = requireArchetypeFixture(createStilt({ height: 0.8, length: 0.26 }, 2));
    const foot = stilt.affordance("foot");
    assert.deepEqual(foot.frame.translation, { x: 0, y: 0.8, z: 0 });
    assert.equal(foot.depth, 0.26);
    assert.deepEqual(stilt.affordance("tip").frame.translation, { x: 0, y: 0, z: 0 });
  });

  test("refuses a height outside its band", (): void => {
    assertArchetypeRefused(createStilt({ height: 2 }, 1));
  });
});
