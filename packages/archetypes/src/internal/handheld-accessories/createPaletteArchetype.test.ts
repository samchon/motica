import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPaletteArchetype } from "./createPaletteArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createPaletteArchetype", (): void => {
  test("holds the board from below 40 mm in from its -X edge, through its thickness", (): void => {
    for (const kind of ["palette", "cloth", "ribbon"] satisfies ("palette" | "cloth" | "ribbon")[]) {
      const board = requireArchetypeFixture(createPaletteArchetype({ kind }));
      const x = archetypeExtent(board, "x");
      const y = archetypeExtent(board, "y");
      const hold = board.affordance("hold");
      assert.ok(Math.abs(hold.frame.translation.x - (x.low + 0.04)) <= 1e-12);
      assert.ok(Math.abs(hold.frame.translation.y - y.low) <= 1e-12);
      assert.ok(Math.abs(AutoMovieEngineQuaternion.rotateVector(hold.frame.rotation, { x: 0, y: 1, z: 0 }).y + 1) <= 1e-12);
      assert.ok(Math.abs((hold.aperture ?? 0) - y.size) <= 1e-12);
    }
  });

  test("leaves the held 100 mm free and offers the rest of the top as the working face", (): void => {
    for (const kind of ["palette", "cloth", "ribbon"] satisfies ("palette" | "cloth" | "ribbon")[]) {
      const board = requireArchetypeFixture(createPaletteArchetype({ kind }));
      const x = archetypeExtent(board, "x");
      const face = board.affordance("face");
      const width: number = face.width ?? 0;
      assert.ok(Math.abs(width - (x.size - 0.1)) <= 1e-12);
      assert.ok(Math.abs(face.frame.translation.x + width / 2 - x.high) <= 1e-12, "flush with the +X edge");
      assert.ok(Math.abs(face.frame.translation.y - archetypeExtent(board, "y").high) <= 1e-12);
    }
  });
});
