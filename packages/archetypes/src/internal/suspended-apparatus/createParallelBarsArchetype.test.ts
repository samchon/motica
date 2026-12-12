import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createParallelBarsArchetype } from "./createParallelBarsArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The upright posts' radius and their set-in from the bars' ends, as a share of half the length. */
const UPRIGHT: number = 0.025;
const SET: number = 0.65;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createParallelBarsArchetype", (): void => {
  test("lays two level bars of the drawn length side by side at the drawn spacing", (): void => {
    const bars = requireArchetypeFixture(createParallelBarsArchetype({ kind: "parallelBars", spacing: 0.48, diameter: 0.045 }, 1));
    for (const bar of ["bar-left", "bar-right"]) {
      near(archetypeExtent(bars, "z", [bar]).size, 3.5, `${bar} length`);
      near(archetypeExtent(bars, "y", [bar]).size, 0.045, `${bar} thickness`);
    }
    const left = archetypeExtent(bars, "x", ["bar-left"]);
    const right = archetypeExtent(bars, "x", ["bar-right"]);
    near((left.low + left.high) / 2 - (right.low + right.high) / 2, 0.48, "spacing between the bars' axes");
    near(archetypeExtent(bars, "y", ["bar-left"]).low, archetypeExtent(bars, "y", ["bar-right"]).low, "level");
  });

  test("stands each bar on two uprights from the floor to its underside, set in from its ends", (): void => {
    const bars = requireArchetypeFixture(createParallelBarsArchetype({ kind: "dipStation", length: 0.6 }, 2));
    for (const side of ["left", "right"]) {
      const under: number = archetypeExtent(bars, "y", [`bar-${side}`]).low;
      for (const [end, sign] of [
        ["front", 1],
        ["back", -1],
      ] satisfies ["front" | "back", number][]) {
        const id: string = `upright-${side}-${end}`;
        near(archetypeExtent(bars, "y", [id]).low, 0, `${id} on the floor`);
        near(archetypeExtent(bars, "y", [id]).high, under, `${id} under the bar`);
        near((archetypeExtent(bars, "z", [id]).low + archetypeExtent(bars, "z", [id]).high) / 2, sign * 0.3 * SET, `${id} set in`);
        near(archetypeExtent(bars, "x", [id]).size, 2 * UPRIGHT, `${id} thickness`);
      }
    }
  });

  test("offers each bar to the hands along its axis with its length and thickness", (): void => {
    const bars = requireArchetypeFixture(createParallelBarsArchetype({ kind: "dipStation", length: 0.6, diameter: 0.04, height: 1.3, spacing: 0.55 }, 3));
    for (const [id, x] of [
      ["barLeft", 0.275],
      ["barRight", -0.275],
    ] satisfies ["barLeft" | "barRight", number][]) {
      const bar = bars.affordance(id);
      assert.equal(bar.kind, "bar");
      near(bar.frame.translation.x, x, `${id} across`);
      near(bar.frame.translation.y, (archetypeExtent(bars, "y", ["bar-left"]).low + archetypeExtent(bars, "y", ["bar-left"]).high) / 2, `${id} on the bar's axis`);
      assert.equal(bar.length, 0.6);
      assert.equal(bar.aperture, 0.04);
    }
  });

  test("names and sounds a dip station apart from competition bars", (): void => {
    assert.equal(requireArchetypeFixture(createParallelBarsArchetype({ kind: "dipStation" }, 1)).name, "dip station");
    assert.equal(requireArchetypeFixture(createParallelBarsArchetype({ kind: "parallelBars" }, 1)).name, "parallel bars");
  });
});
