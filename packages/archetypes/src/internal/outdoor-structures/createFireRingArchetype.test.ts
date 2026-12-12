import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createFireRingArchetype } from "./createFireRingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = AutoMovieArchetypeUnits.INCH;

describe("createFireRingArchetype", (): void => {
  test("builds the Belson FR-30-GNG at its single published size for any seed", (): void => {
    for (const seed of [0, 1, 199]) {
      const ring = requireArchetypeFixture(createFireRingArchetype({ kind: "campground" }, seed));
      // Opposite plates 0 and 8 span the outside diameter along Z.
      assert.ok(Math.abs(archetypeExtent(ring, "z", ["plate0", "plate8"]).size - 30 * INCH) <= 1e-9);
      assert.ok(Math.abs(archetypeExtent(ring, "y").size - 8 * INCH) <= 1e-9);
      assert.ok(Math.abs(ring.body.mass - 42 * AutoMovieArchetypeUnits.POUND) <= 1e-9);
    }
  });

  test("stands on the ground with a 3/16 in wall, its rim on the top edge and its fire at the centre", (): void => {
    const ring = requireArchetypeFixture(createFireRingArchetype({ kind: "campground" }, 0));
    const wall = archetypeExtent(ring, "z", ["plate0"]);
    const rim = ring.affordance("rim").frame.translation;
    assert.ok(Math.abs(archetypeExtent(ring, "y").low) <= 1e-9);
    assert.ok(Math.abs(wall.size - (3 / 16) * INCH) <= 1e-9);
    assert.ok(Math.abs(rim.y - 8 * INCH) <= 1e-9);
    assert.ok(rim.z > wall.low && rim.z < wall.high);
    const fire = ring.affordance("fire").frame.translation;
    assert.ok(Math.hypot(fire.x, fire.y, fire.z) <= 1e-12);
  });
});
