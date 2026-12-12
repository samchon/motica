import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createLureArchetype } from "./createLureArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createLureArchetype", (): void => {
  test("ties the line eye at the body's +Z nose, a body a quarter as wide as it is long", (): void => {
    for (const seed of [0, 1, 2]) {
      const lure = requireArchetypeFixture(createLureArchetype({}, seed));
      const z = archetypeExtent(lure, "z");
      assert.ok(Math.abs(archetypeExtent(lure, "x").size - z.size / 4) <= 1e-12);
      assert.ok(Math.abs(archetypeExtent(lure, "y").size - z.size / 4) <= 1e-12);
      const eye = lure.affordance("eye");
      assert.ok(Math.abs(eye.frame.translation.z - z.high) <= 1e-12);
      assert.ok(Math.abs(AutoMovieEngineQuaternion.rotateVector(eye.frame.rotation, { x: 0, y: 1, z: 0 }).z - 1) <= 1e-12);
    }
  });
});
