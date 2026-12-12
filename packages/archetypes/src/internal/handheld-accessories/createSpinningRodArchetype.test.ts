import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createSpinningRodArchetype } from "./createSpinningRodArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createSpinningRodArchetype", (): void => {
  test("runs the blank up the drawn length, gripped over its 120 mm butt", (): void => {
    const rod = requireArchetypeFixture(createSpinningRodArchetype({ length: 2.1, mass: 0.4 }));
    assert.ok(Math.abs(archetypeExtent(rod, "y", ["rod"]).high - 2.1) <= 1e-12);
    assert.ok(Math.abs(rod.affordance("tip").frame.translation.y - 2.1) <= 1e-12);
    const grip = rod.affordance("grip");
    assert.equal(grip.length, 0.12);
    assert.ok(Math.abs(grip.frame.translation.y - 0.06) <= 1e-12);
    assert.equal(rod.body?.mass, 0.4);
    assertArchetypeRefused(createSpinningRodArchetype({ length: 3 }), { axis: "length" });
  });

  test("hangs the reel just above the grip and swings the knob the drawn crank radius from the hub", (): void => {
    for (const crank of [0.045, 0.055]) {
      const rod = requireArchetypeFixture(createSpinningRodArchetype({ crank }, 4));
      const hub = rod.affordance("crank");
      const handle = rod.affordance("handle");
      assert.equal(handle.rides, "crank");
      assert.deepEqual(hub.parts, ["arm", "knob"]);
      assert.ok(Math.abs(hub.frame.translation.y - handle.frame.translation.y - crank) <= 1e-12);
      assert.ok(Math.abs(hub.frame.translation.z - handle.frame.translation.z) <= 1e-12);
      const reel = archetypeExtent(rod, "y", ["reel"]);
      assert.ok(Math.abs((reel.low + reel.high) / 2 - 0.17) <= 1e-12);
      assert.ok(reel.low >= 0.12, "clear of the grip");
      const knob = archetypeExtent(rod, "x", ["knob"]);
      assert.ok(handle.frame.translation.x >= knob.low && handle.frame.translation.x <= knob.high, "held on the knob");
    }
  });
});
