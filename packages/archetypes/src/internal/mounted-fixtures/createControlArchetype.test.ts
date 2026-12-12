import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { createControlArchetype } from "./createControlArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

describe("createControlArchetype", (): void => {
  test("puts a DIN 6337 lever's ball its length l1 from the hub, risen 20 degrees off the panel", (): void => {
    // The 80 mm lever: hub b 14.5 mm along the bore, ball d5 20 mm, 53 g.
    const lever = requireArchetypeFixture(createControlArchetype({ kind: "lever", lever: "80", height: 1 }));
    const rise: number = (20 * Math.PI) / 180;
    near(lever.affordance("knob").frame.translation, {
      x: 0,
      y: 1 + 0.08 * Math.cos(rise),
      z: 0.0145 / 2 + 0.08 * Math.sin(rise),
    });
    near(lever.affordance("shaft").frame.translation, { x: 0, y: 1, z: 0 });
    assert.equal(lever.affordance("knob").aperture, 0.02);
    assert.equal(lever.affordance("knob").rides, "shaft");
    assert.equal(lever.properties.mass, 0.053);
  });

  test("stands a Harmony XB4 selector head 27 mm proud and turns it 45 degrees each way", (): void => {
    const dial = requireArchetypeFixture(createControlArchetype({ kind: "dial", height: 1 }));
    const head = dial.affordance("dial");
    near(head.frame.translation, { x: 0, y: 1, z: 0.027 });
    assert.equal(head.travel, 45);
    assert.equal(head.reverse, 45);
    assert.equal(dial.properties.mass, 0.04);
  });

  test("refuses an axis height outside the ADA side reach band", (): void => {
    assertArchetypeRefused(createControlArchetype({ kind: "dial", height: 2 }), { kind: "parameter", archetype: "control", axis: "height", value: 2 });
  });
});
