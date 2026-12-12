import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createLipstickArchetype } from "./createLipstickArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createLipstickArchetype", (): void => {
  test("runs a 15 mm bullet out of the case's far end, applied by its tip along +Z", (): void => {
    for (const seed of [0, 1, 2]) {
      const lipstick = requireArchetypeFixture(createLipstickArchetype({}, seed));
      const casing = archetypeExtent(lipstick, "z", ["case"]);
      const bullet = archetypeExtent(lipstick, "z", ["bullet"]);
      assert.ok(Math.abs(bullet.low - casing.high) <= 1e-12 && Math.abs(bullet.size - 0.015) <= 1e-12);
      assert.ok(archetypeExtent(lipstick, "x", ["bullet"]).size < archetypeExtent(lipstick, "x", ["case"]).size, "slimmer than its case");
      const face = lipstick.affordance("face");
      assert.ok(Math.abs(face.frame.translation.z - bullet.high) <= 1e-12);
      assert.ok(Math.abs(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }).z - 1) <= 1e-12);
    }
  });

  test("pinches the case over its whole length", (): void => {
    const lipstick = requireArchetypeFixture(createLipstickArchetype({}, 7));
    const casing = archetypeExtent(lipstick, "z", ["case"]);
    const grip = lipstick.affordance("grip");
    assert.ok(Math.abs(grip.frame.translation.z - (casing.low + casing.high) / 2) <= 1e-12);
    assert.ok(Math.abs((grip.length ?? 0) - casing.size) <= 1e-12);
    assert.ok(Math.abs((grip.aperture ?? 0) - archetypeExtent(lipstick, "x", ["case"]).size) <= 1e-12);
  });
});
