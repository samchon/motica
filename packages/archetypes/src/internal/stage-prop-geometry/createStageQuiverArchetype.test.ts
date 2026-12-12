import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageQuiverArchetype } from "./createStageQuiverArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("spreads the arrows over the mouth on Vogel's spiral, each a golden angle round from the last", (): void => {
  const golden: number = Math.PI * (3 - Math.sqrt(5));
  for (const count of [1, 12, 50]) {
    const quiver = requireArchetypeFixture(createStageQuiverArchetype({ slots: count }, 2));
    const { length, diameter } = quiver.dimensions;
    assert.ok(length !== undefined && diameter !== undefined);
    for (let k: number = 0; k < count; k++) {
      const at = quiver.affordance(`slot${k + 1}`).frame.translation;
      assert.equal(at.y, length);
      assert.ok(Math.abs(Math.hypot(at.x, at.z) - (diameter / 2) * Math.sqrt((k + 0.5) / count)) <= 1e-15, `${count} ${k}`);
      const turn: number = Math.atan2(at.z, at.x) - golden * k;
      assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= 1e-12, `${count} ${k}`);
    }
  }
});

test("opens the socket at the mouth and hangs belt and strap from the back at the mouth and halfway down", (): void => {
  const quiver = requireArchetypeFixture(createStageQuiverArchetype({}, 3));
  const { length, diameter } = quiver.dimensions;
  assert.ok(length !== undefined && diameter !== undefined);
  assert.deepEqual(quiver.affordance("socket").frame.translation, { x: 0, y: length, z: 0 });
  assert.deepEqual(quiver.affordance("belt").frame.translation, { x: -diameter / 2, y: length, z: 0 });
  assert.deepEqual(quiver.affordance("strap").frame.translation, { x: -diameter / 2, y: length / 2, z: 0 });
});
