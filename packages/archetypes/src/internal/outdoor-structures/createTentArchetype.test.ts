import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeTent } from "../../nature/AutoMovieArchetypeTent";
import { createTentArchetype } from "./createTentArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const SOURCE: string = "UNHCR Family Tent eco-design";

function tent(seed: number): Extract<ReturnType<typeof createTentArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] {
  return requireArchetypeFixture(createTentArchetype({ kind: "reliefFamily" }, seed));
}

describe("createTentArchetype", (): void => {
  test("draws the relief family tent inside UNHCR's sizes and weight", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (
          [
            ["frame width", 4, 4, (s: number) => archetypeExtent(tent(s), "x", ["walls"]).size],
            ["frame length", 4, 4, (s: number) => archetypeExtent(tent(s), "z", ["walls"]).size],
            ["side wall", 1.25, 1.4, (s: number) => archetypeExtent(tent(s), "y", ["walls"]).size],
            ["vestibule to vestibule", 6.6, 6.6, (s: number) => archetypeExtent(tent(s), "z").size],
            ["mass", 49, 53, (s: number) => tent(s).body.mass],
          ] satisfies [string, number, number, (s: number) => number][]
        ).map(([name, minimum, maximum, measure]) => ({
          name,
          minimum,
          maximum,
          source: SOURCE,
          measure,
        })),
      ),
      [],
    );
  });

  test("stands on the ground with its ridge at 2.2 m within a roof slab", (): void => {
    for (const seed of [0, 1, 2]) {
      const made = tent(seed);
      assert.ok(Math.abs(archetypeExtent(made, "y").low) <= 1e-9);
      assert.ok(Math.abs(archetypeExtent(made, "y").high - 2.2) <= 4 * AutoMovieArchetypeTent.SLAB);
    }
  });

  test("opens its outer doors at the vestibules and its inner doors at the frame", (): void => {
    for (const seed of [0, 1, 2]) {
      const made = tent(seed);
      for (const [id, z, width, height] of [
        ["frontDoor", 3.3, 1.3, 1.4],
        ["backDoor", -3.3, 1.3, 1.4],
        ["frontInnerDoor", 2, 1, 1.75],
        ["backInnerDoor", -2, 1, 1.75],
      ] satisfies [AutoMovieArchetypeTent.Affordance, number, number, number][]) {
        const door = made.affordance(id);
        assert.ok(Math.abs(door.frame.translation.z - z) <= 1e-9, id);
        assert.ok(Math.abs(door.frame.translation.y) <= 1e-12, id);
        assert.ok(Math.abs((door.width ?? NaN) - width) <= 1e-12, id);
        assert.ok(Math.abs((door.height ?? NaN) - height) <= 1e-12, id);
      }
    }
  });
});
