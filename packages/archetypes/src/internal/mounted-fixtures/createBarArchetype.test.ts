import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeBar } from "../../architecture/AutoMovieArchetypeBar";
import { createBarArchetype } from "./createBarArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

test("tops a FIG high bar's upper edge at its authored height", (): void => {
  // FIG Apparatus Norms: upper edge 280 cm, a 2.8 cm bar 240 cm between the attachments.
  const bar = requireArchetypeFixture(createBarArchetype({ kind: "high", height: 2.8 }));
  const grip = bar.affordance("bar");
  assert.ok(Math.abs(grip.frame.translation.y + 0.014 - 2.8) <= 1e-12);
  assert.equal(grip.length, 2.4);
  assert.equal(grip.aperture, 0.028);
});

test("gives each ADA grab bar its wall's least length and stands it 38 mm off the wall", (): void => {
  // 604.5: at least 36 in (915 mm) on the rear wall and 42 in (1065 mm) on the side wall.
  for (const [wall, length] of [
    ["rear", 0.915],
    ["side", 1.065],
  ] satisfies [AutoMovieArchetypeBar.Wall, number][]) {
    const bar = requireArchetypeFixture(createBarArchetype({ kind: "grab", wall, diameter: 0.04, height: 0.9 }));
    assert.equal(bar.affordance("bar").length, length, wall);
    // 609.4: the top of the gripping surface at the authored height.
    assert.ok(Math.abs(bar.affordance("bar").frame.translation.y + 0.02 - 0.9) <= 1e-12, wall);
    // 609.3: each support runs from the bar's axis back to the wall 38 mm behind its back face.
    for (const id of ["support-left", "support-right"]) {
      const support = bar.parts.find((part) => part.id === id);
      assert.ok(support?.transform && support.geometry.type === "primitive" && "height" in support.geometry.shape, `${wall} ${id}`);
      assert.ok(Math.abs(support.geometry.shape.height - (0.038 + 0.02)) <= 1e-12, `${wall} ${id}`);
      assert.ok(Math.abs(support.transform.translation.z + (0.038 + 0.02) / 2) <= 1e-12, `${wall} ${id}`);
    }
  }
});

test("refuses a grab bar outside ADA 609.4's 33 to 36 in", (): void => {
  assertArchetypeRefused(createBarArchetype({ kind: "grab", height: 0.95 }), { archetype: "bar", axis: "height", feasible: { kind: "range", minimum: 0.84, maximum: 0.915, unit: "m" } });
});
