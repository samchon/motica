import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPullUpBarArchetype } from "./createPullUpBarArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createPullUpBarArchetype", (): void => {
  test("builds the FIG horizontal bar 2.8 m up, 2.4 m between its uprights and 28 mm across", (): void => {
    const bar = requireArchetypeFixture(createPullUpBarArchetype({ kind: "horizontalBar" }, 1));
    near(archetypeExtent(bar, "x", ["bar"]).size, 2.4, "length");
    near(archetypeExtent(bar, "y", ["bar"]).size, 0.028, "diameter");
    near((archetypeExtent(bar, "y", ["bar"]).low + archetypeExtent(bar, "y", ["bar"]).high) / 2, 2.8, "height");
    assert.equal(bar.name, "horizontal bar");
  });

  test("stands an upright on the floor just outside each end, up to the bar's axis", (): void => {
    const bar = requireArchetypeFixture(createPullUpBarArchetype({ kind: "gym", length: 1.2, height: 2.2, diameter: 0.03 }, 2));
    for (const [part, sign] of [["upright-left", 1], ["upright-right", -1]] satisfies [string, number][]) {
      near(archetypeExtent(bar, "y", [part]).low, 0, `${part} on the floor`);
      near(archetypeExtent(bar, "y", [part]).high, 2.2, `${part} to the bar`);
      const x = archetypeExtent(bar, "x", [part]);
      near(sign > 0 ? x.low : x.high, sign * 0.6, `${part} beside the bar's end`);
    }
    assert.equal(bar.name, "pull-up bar");
  });

  test("hangs from the bar at its middle over its whole length", (): void => {
    const bar = requireArchetypeFixture(createPullUpBarArchetype({ kind: "gym", length: 1.2, height: 2.2, diameter: 0.03 }, 3));
    const grip = bar.affordance("bar");
    assert.deepEqual(grip.frame.translation, { x: 0, y: 2.2, z: 0 });
    assert.equal(grip.length, 1.2);
    assert.equal(grip.aperture, 0.03);
  });

  test("refuses a gym figure on the FIG bar", (): void => {
    assertArchetypeRefused(createPullUpBarArchetype({ kind: "horizontalBar", height: 2.2 }, 1));
  });
});
