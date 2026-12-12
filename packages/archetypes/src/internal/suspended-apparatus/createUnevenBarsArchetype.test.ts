import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createUnevenBarsArchetype } from "./createUnevenBarsArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The FIG apparatus norms for uneven bars, metres: low and high bar tops, the bars' length, and the inner diagonal between them. */
const LOW: readonly [number, number] = [1.74, 1.76];
const HIGH: readonly [number, number] = [2.54, 2.56];
const LENGTH: readonly [number, number] = [2.39, 2.41];
const DIAGONAL: readonly [number, number] = [1.3, 1.81];

type Bars = Extract<ReturnType<typeof createUnevenBarsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

/** The inner diagonal: the gap between the two bars' surfaces along the line joining their axes. */
function diagonal(bars: Bars): number {
  const low = bars.affordance("lowBar").frame.translation;
  const high = bars.affordance("highBar").frame.translation;
  return Math.hypot(high.y - low.y, high.z - low.z) - archetypeExtent(bars, "y", ["lowBar"]).size;
}

function band(name: string, range: readonly [number, number], measure: (bars: Bars) => number) {
  return { name, minimum: range[0], maximum: range[1], source: "FIG apparatus norms", measure: (s: number): number => measure(requireArchetypeFixture(createUnevenBarsArchetype({}, s))) };
}

describe("createUnevenBarsArchetype", (): void => {
  test("draws the bar tops, length and inner diagonal across the norms", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        band("low bar top", LOW, (b) => archetypeExtent(b, "y", ["lowBar"]).high),
        band("high bar top", HIGH, (b) => archetypeExtent(b, "y", ["highBar"]).high),
        band("bar length", LENGTH, (b) => archetypeExtent(b, "x", ["lowBar"]).size),
        band("inner diagonal", DIAGONAL, diagonal),
      ]),
      [],
    );
  });

  test("spaces the bars so the gap along their joining line is the chosen diagonal", (): void => {
    for (const chosen of [1.3, 1.55, 1.81]) near(diagonal(requireArchetypeFixture(createUnevenBarsArchetype({ diagonal: chosen }, 1))), chosen, `diagonal ${chosen}`);
  });

  test("sets the low bar behind the high bar, centred between them on the feet", (): void => {
    const bars: Bars = requireArchetypeFixture(createUnevenBarsArchetype({}, 2));
    const low = bars.affordance("lowBar").frame.translation;
    const high = bars.affordance("highBar").frame.translation;
    assert(low.z < 0 && high.z > 0, "low bar at -Z, high bar at +Z");
    near(low.z + high.z, 0, "centred");
    near(archetypeExtent(bars, "z", ["foot-left"]).low + archetypeExtent(bars, "z", ["foot-left"]).high, 0, "foot centred");
    assert(archetypeExtent(bars, "z", ["foot-left"]).high > high.z && archetypeExtent(bars, "z", ["foot-left"]).low < low.z, "the feet reach under both bars");
  });

  test("stands each bar's posts on the feet up to its axis", (): void => {
    const bars: Bars = requireArchetypeFixture(createUnevenBarsArchetype({}, 3));
    for (const bar of ["lowBar", "highBar"] satisfies ("lowBar" | "highBar")[]) {
      const axis: number = bars.affordance(bar).frame.translation.y;
      for (const end of ["left", "right"]) {
        const post: string = `${bar}-post-${end}`;
        near(archetypeExtent(bars, "y", [post]).low, archetypeExtent(bars, "y", [`foot-${end}`]).high, `${post} on its foot`);
        assert(archetypeExtent(bars, "y", [post]).high >= axis - 1e-9, `${post} reaches the bar`);
      }
      assert.equal(bars.affordance(bar).kind, "bar");
    }
    near(archetypeExtent(bars, "y").low, 0, "on the floor");
  });
});
