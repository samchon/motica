import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createAxillaryCrutchArchetype } from "./createAxillaryCrutchArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

describe("createAxillaryCrutchArchetype", (): void => {
  test("tops the crutch with its pad at the drawn length and sets the handgrip at 0.485/0.72 of it", (): void => {
    for (const length of [45 * INCH, 61 * INCH]) {
      const crutch = requireArchetypeFixture(createAxillaryCrutchArchetype({ length }, 1));
      const y = archetypeExtent(crutch, "y");
      assert.ok(Math.abs(y.low) <= 1e-12 && Math.abs(y.high - length) <= 1e-12);
      const pad = crutch.affordance("pad");
      assert.ok(Math.abs(pad.frame.translation.y - length) <= 1e-12);
      assert.ok(Math.abs(archetypeExtent(crutch, "y", ["pad"]).high - length) <= 1e-12);
      const grip = crutch.affordance("grip");
      assert.ok(Math.abs(grip.frame.translation.y - (0.485 / 0.72) * length) <= 1e-12);
      const bar = archetypeExtent(crutch, "y", ["handgrip"]);
      assert.ok(Math.abs((bar.low + bar.high) / 2 - grip.frame.translation.y) <= 1e-12, "on the handgrip's axis");
    }
  });

  test("grips the handgrip across the shaft's diameter and stands the tip on the floor", (): void => {
    const crutch = requireArchetypeFixture(createAxillaryCrutchArchetype({}, 3));
    assert.ok(Math.abs((crutch.affordance("grip").aperture ?? 0) - archetypeExtent(crutch, "x", ["shaft"]).size) <= 1e-12);
    assert.equal(crutch.affordance("tip").frame.translation.y, 0);
  });
});
