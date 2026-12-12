import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createTissueArchetype } from "./createTissueArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createTissueArchetype", (): void => {
  test("lays a sheet flat with its face over the whole upper side and a pinch through its middle", (): void => {
    for (const seed of [0, 1, 2]) {
      const tissue = requireArchetypeFixture(createTissueArchetype({}, seed));
      const y = archetypeExtent(tissue, "y");
      assert.ok(Math.abs(y.low) <= 1e-12);
      const face = tissue.affordance("face");
      assert.ok(Math.abs(face.frame.translation.y - y.high) <= 1e-12);
      assert.ok(Math.abs((face.width ?? 0) - archetypeExtent(tissue, "x").size) <= 1e-12);
      assert.ok(Math.abs((face.depth ?? 0) - archetypeExtent(tissue, "z").size) <= 1e-12);
      const grip = tissue.affordance("grip");
      assert.ok(Math.abs(grip.frame.translation.y - y.size / 2) <= 1e-12);
      assert.ok(Math.abs((grip.aperture ?? 0) - y.size) <= 1e-12);
    }
  });

  test("keeps a read sheet size: 198 to 210 mm by 203 to 213 mm", (): void => {
    for (let seed: number = 0; seed < 10; seed++) {
      const tissue = requireArchetypeFixture(createTissueArchetype({}, seed));
      const width: number = archetypeExtent(tissue, "x").size;
      const length: number = archetypeExtent(tissue, "z").size;
      assert.ok(width >= 0.203 - 1e-12 && width <= 0.213 + 1e-12, `width ${width}`);
      assert.ok(length >= 0.198 - 1e-12 && length <= 0.21 + 1e-12, `length ${length}`);
    }
  });
});
