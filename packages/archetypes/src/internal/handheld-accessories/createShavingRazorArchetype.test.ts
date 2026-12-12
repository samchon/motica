import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createShavingRazorArchetype } from "./createShavingRazorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

describe("createShavingRazorArchetype", (): void => {
  test("builds a read razor whole, ending in a 40 by 15 mm cartridge", (): void => {
    for (const [model, length, mass] of [
      ["edwinJagger", 0.129, 0.087],
      ["gilletteMach3", 5.4 * INCH, 0.035],
    ] satisfies ["edwinJagger" | "gilletteMach3", number, number][]) {
      const razor = requireArchetypeFixture(createShavingRazorArchetype({ model }, 1));
      assert.ok(Math.abs(archetypeExtent(razor, "z").size - length) <= 1e-12, `${model} length`);
      assert.equal(razor.body?.mass, mass);
      assert.ok(Math.abs(archetypeExtent(razor, "x", ["head"]).size - 0.04) <= 1e-12);
      assert.ok(Math.abs(archetypeExtent(razor, "z", ["head"]).size - 0.015) <= 1e-12);
    }
  });
});
