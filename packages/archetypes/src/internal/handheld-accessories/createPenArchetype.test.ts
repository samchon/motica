import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPenArchetype } from "./createPenArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createPenArchetype", (): void => {
  test("writes at the barrel's +Z end and is pinched 30 mm behind it", (): void => {
    for (const seed of [0, 1, 2]) {
      const pen = requireArchetypeFixture(createPenArchetype({}, seed));
      const z = archetypeExtent(pen, "z");
      const face = pen.affordance("face");
      assert.ok(Math.abs(face.frame.translation.z - z.high) <= 1e-12);
      assert.ok(Math.abs(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }).z - 1) <= 1e-12);
      const grip = pen.affordance("grip");
      assert.ok(Math.abs(grip.frame.translation.z - (z.high - 0.03)) <= 1e-12);
      assert.ok(Math.abs((grip.aperture ?? 0) - archetypeExtent(pen, "x").size) <= 1e-12);
    }
  });

  test("lies on Y zero with a read length of 144.5 to 149 mm", (): void => {
    for (let seed: number = 0; seed < 10; seed++) {
      const pen = requireArchetypeFixture(createPenArchetype({}, seed));
      const length: number = archetypeExtent(pen, "z").size;
      assert.ok(length >= 0.1445 - 1e-12 && length <= 0.149 + 1e-12, `length ${length}`);
      assert.ok(Math.abs(archetypeExtent(pen, "y").low) <= 1e-12);
    }
  });
});
