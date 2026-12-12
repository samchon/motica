import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createSnorkelArchetype } from "./createSnorkelArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createSnorkelArchetype", (): void => {
  test("runs the barrel up its drawn length from the mouthpiece to the top opening", (): void => {
    for (const seed of [0, 1, 2]) {
      const snorkel = requireArchetypeFixture(createSnorkelArchetype({}, seed));
      const barrel = archetypeExtent(snorkel, "y", ["barrel"]);
      const top = snorkel.affordance("top").frame.translation;
      assert.ok(Math.abs(barrel.low) <= 1e-12 && Math.abs(barrel.high - top.y) <= 1e-12);
      const x = archetypeExtent(snorkel, "x", ["barrel"]);
      const z = archetypeExtent(snorkel, "z", ["barrel"]);
      assert.ok(Math.abs((x.low + x.high) / 2 - top.x) <= 1e-12 && Math.abs((z.low + z.high) / 2 - top.z) <= 1e-12, "the opening caps the barrel");
    }
  });

  test("worn at the mouthpiece's open end, the model's origin", (): void => {
    const snorkel = requireArchetypeFixture(createSnorkelArchetype({}, 4));
    const wear = snorkel.affordance("wear").frame.translation;
    assert.deepEqual([wear.x, wear.y, wear.z], [0, 0, 0]);
    const mouth = archetypeExtent(snorkel, "x", ["mouthpiece"]);
    const barrel = archetypeExtent(snorkel, "x", ["barrel"]);
    // A straight mouthpiece from the origin to the barrel's foot is centred half way to the barrel's axis.
    assert.ok(Math.abs((mouth.low + mouth.high) / 2 - (barrel.low + barrel.high) / 4) <= 1e-9, "the mouthpiece reaches the barrel's foot");
  });
});
