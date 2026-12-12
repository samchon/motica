import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCombArchetype } from "./createCombArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createCombArchetype", (): void => {
  test("hangs the teeth under the spine and holds the spine sideways along its whole length", (): void => {
    for (const seed of [0, 1, 2]) {
      const comb = requireArchetypeFixture(createCombArchetype({}, seed));
      const spine = archetypeExtent(comb, "y", ["spine"]);
      const teeth = archetypeExtent(comb, "y", ["teeth"]);
      assert.ok(Math.abs(teeth.high - spine.low) <= 1e-12, "the teeth meet the spine");
      assert.ok(Math.abs(teeth.low) <= 1e-12, "the tooth tips rest on Y zero");
      const grip = comb.affordance("grip");
      const z = archetypeExtent(comb, "z");
      assert.ok(Math.abs(grip.frame.translation.y - (spine.low + spine.high) / 2) <= 1e-12);
      assert.ok(Math.abs((grip.length ?? 0) - z.size) <= 1e-12);
      assert.ok(Math.abs((grip.aperture ?? 0) - archetypeExtent(comb, "x", ["spine"]).size) <= 1e-12);
    }
  });

  test("combs with the tooth tips: the face points down at Y zero, half way along", (): void => {
    const comb = requireArchetypeFixture(createCombArchetype({ length: 0.13 }, 4));
    const face = comb.affordance("face");
    assert.ok(Math.abs(face.frame.translation.z - 0.065) <= 1e-12 && face.frame.translation.y === 0);
    assert.ok(Math.abs(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }).y + 1) <= 1e-12);
    assert.equal(face.length, 0.13);
  });
});
