import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createSqueezeTubeArchetype } from "./createSqueezeTubeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createSqueezeTubeArchetype", (): void => {
  test("caps the Alltub diameter's body with a 15 mm cap that twists off two turns", (): void => {
    for (const [model, width] of [
      ["alltub19", 0.019],
      ["alltub40", 0.04],
    ] satisfies ["alltub19" | "alltub40", number][]) {
      const tube = requireArchetypeFixture(createSqueezeTubeArchetype({ model }, 2));
      assert.ok(Math.abs(archetypeExtent(tube, "x", ["body"]).size - width) <= 1e-12);
      const body = archetypeExtent(tube, "z", ["body"]);
      const cap = archetypeExtent(tube, "z", ["cap"]);
      assert.ok(Math.abs(cap.low - body.high) <= 1e-12 && Math.abs(cap.size - 0.015) <= 1e-12);
      const knob = tube.affordance("cap");
      assert.ok(Math.abs(knob.frame.translation.z - (cap.low + cap.high) / 2) <= 1e-12);
      assert.equal(knob.travel, 720);
      assert.ok(Math.abs(tube.affordance("face").frame.translation.z - cap.high) <= 1e-12, "dispenses at the cap's end");
    }
  });

  test("squeezes the body in a power grip over its whole length", (): void => {
    const tube = requireArchetypeFixture(createSqueezeTubeArchetype({ model: "alltub25" }, 0));
    const body = archetypeExtent(tube, "z", ["body"]);
    const grip = tube.affordance("grip");
    assert.ok(Math.abs((grip.length ?? 0) - body.size) <= 1e-12);
    assert.ok(Math.abs(grip.frame.translation.z - body.size / 2) <= 1e-12);
    assert.equal(grip.aperture, 0.025);
  });
});
