import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createInfantArchetype } from "./createInfantArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createInfantArchetype", (): void => {
  test("tops the swaddled bundle with the head, the whole infant as long as drawn", (): void => {
    for (const [length, head] of [
      [0.42, 0.11],
      [0.5, 0.13],
    ] satisfies [number, number][]) {
      const infant = requireArchetypeFixture(createInfantArchetype({ length, head }, 1));
      const y = archetypeExtent(infant, "y");
      assert.ok(Math.abs(y.low) <= 1e-12 && Math.abs(y.high - length) <= 1e-12);
      assert.ok(Math.abs(archetypeExtent(infant, "y", ["head"]).size - head) <= 1e-12);
      assert.ok(Math.abs(archetypeExtent(infant, "y", ["bundle"]).high - (length - head)) <= 1e-12, "the head sits on the bundle");
      assert.ok(Math.abs(infant.affordance("head").frame.translation.y - (length - head / 2)) <= 1e-12);
    }
  });

  test("cradles the seat under the bundle and supports the nape and back on its -Z side", (): void => {
    const infant = requireArchetypeFixture(createInfantArchetype({}, 3));
    const z = archetypeExtent(infant, "z", ["bundle"]);
    const neck: number = archetypeExtent(infant, "y", ["bundle"]).high;
    assert.equal(infant.affordance("seat").frame.translation.y, 0);
    assert.ok(Math.abs((infant.affordance("seat").aperture ?? 0) - z.size) <= 1e-12);
    for (const id of ["nape", "back"] satisfies ("nape" | "back")[]) assert.ok(Math.abs(infant.affordance(id).frame.translation.z - z.low) <= 1e-12, id);
    assert.ok(Math.abs(infant.affordance("nape").frame.translation.y - neck) <= 1e-12);
    assert.ok(infant.affordance("mouth").frame.translation.z > 0 && infant.affordance("mouth").frame.translation.y > neck, "the mouth on the head's front");
  });
});
