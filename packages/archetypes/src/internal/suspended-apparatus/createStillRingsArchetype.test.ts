import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createStillRingsArchetype } from "./createStillRingsArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The repository's FIG norms for still rings, metres. */
const NORMS = {
  opening: [0.179, 0.181],
  diameter: [0.027, 0.029],
  spacing: [0.495, 0.505],
  strapLength: [0.69, 0.71],
} satisfies Record<string, [number, number]>;
const SECTIONS: number = 12;

type Rings = Extract<ReturnType<typeof createStillRingsArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

function ringParts(side: "left" | "right"): string[] {
  return Array.from({ length: SECTIONS }, (_, i: number): string => `${side}-ring-${i}`);
}

describe("createStillRingsArchetype", (): void => {
  test("draws the rings, their spacing and the straps across the norms", (): void => {
    const names: readonly (keyof typeof NORMS)[] = [
      "opening",
      "diameter",
      "spacing",
      "strapLength",
    ];
    const left: string[] = ringParts("left");
    assert.deepEqual(
      archetypeBandSweep.measure(
        names.map((name): archetypeBandSweep.IRow<Record<keyof typeof NORMS, number>> => ({
          name,
          minimum: NORMS[name][0],
          maximum: NORMS[name][1],
          source: "FIG norms",
          measure: (measured) => measured[name],
        })),
        (seed) => {
          const rings: Rings = requireArchetypeFixture(createStillRingsArchetype({}, seed));
          const shapes = rings.shapes();
          const diameter: number = archetypeExtent(shapes, "z", left).size;
          return {
            opening: archetypeExtent(shapes, "x", left).size - 2 * diameter,
            diameter,
            spacing: rings.affordance("leftPivot").frame.translation.x -
              rings.affordance("rightPivot").frame.translation.x,
            strapLength: archetypeExtent(shapes, "y", ["left-strap"]).size,
          };
        },
      ),
      [],
    );
  });

  test("hangs each ring's inner bottom at the inner height, its pivot the suspension above", (): void => {
    const rings: Rings = requireArchetypeFixture(createStillRingsArchetype({ innerHeight: 2.9, suspension: 3, opening: 0.18, diameter: 0.028 }, 1));
    for (const side of ["left", "right"] satisfies ("left" | "right")[]) {
      const y = archetypeExtent(rings, "y", ringParts(side));
      near(y.low + 0.028, 2.9, `${side} ring's inner bottom`);
      near(y.size, 0.18 + 2 * 0.028, `${side} ring's outer height`);
      near(rings.affordance(`${side}Pivot`).frame.translation.y, 5.9, `${side} pivot`);
      near(rings.affordance(`${side}Grip`).frame.translation.y, 2.9 - 0.014, `${side} grip on the bottom tube's axis`);
    }
  });

  test("runs strap and cable unbroken from the ring's top to the pivot", (): void => {
    const rings: Rings = requireArchetypeFixture(createStillRingsArchetype({}, 2));
    for (const side of ["left", "right"] satisfies ("left" | "right")[]) {
      near(archetypeExtent(rings, "y", [`${side}-strap`]).low, archetypeExtent(rings, "y", ringParts(side)).high, `${side} strap on the ring`);
      near(archetypeExtent(rings, "y", [`${side}-cable`]).high, rings.affordance(`${side}Pivot`).frame.translation.y, `${side} cable to the pivot`);
      assert(archetypeExtent(rings, "y", [`${side}-cable`]).low <= archetypeExtent(rings, "y", [`${side}-strap`]).high + 1e-9, `${side} cable meets the strap`);
    }
  });

  test("swings each ring with its strap and cable on its pivot, its grip riding it", (): void => {
    const rings: Rings = requireArchetypeFixture(createStillRingsArchetype({}, 3));
    for (const side of ["left", "right"] satisfies ("left" | "right")[]) {
      const pivot = rings.affordance(`${side}Pivot`);
      assert.equal(pivot.kind, "hinge");
      assert.deepEqual(pivot.parts, [`${side}-cable`, `${side}-strap`, ...ringParts(side)]);
      assert.equal(pivot.travel, 80);
      assert.equal(pivot.reverse, 80);
      assert.equal(rings.affordance(`${side}Grip`).rides, `${side}Pivot`);
    }
  });

  test("carries the pivots on a beam over two posts standing on the floor", (): void => {
    const rings: Rings = requireArchetypeFixture(createStillRingsArchetype({}, 4));
    const pivot: number = rings.affordance("leftPivot").frame.translation.y;
    near(archetypeExtent(rings, "y", ["beam"]).low, pivot, "beam at the pivots");
    for (const side of ["left", "right"]) {
      near(archetypeExtent(rings, "y", [`${side}-post`]).low, 0, `${side} post on the floor`);
      near(archetypeExtent(rings, "y", [`${side}-post`]).high, pivot, `${side} post under the beam`);
      near(archetypeExtent(rings, "y", [`${side}-foot`]).low, 0, `${side} foot on the floor`);
    }
    assert(archetypeExtent(rings, "x", ["beam"]).size > archetypeExtent(rings, "x", ["left-post", "right-post"]).size - 1e-9, "the beam spans the posts");
  });
});
