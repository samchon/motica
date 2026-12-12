import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBalanceBeamArchetype } from "./createBalanceBeamArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** World Gymnastics Apparatus Norms, WAG 3 §2.1: length, top height, top width, section width and depth, metres. */
const WAG3 = { length: [4.99, 5.01], height: [1.24, 1.26], width: [0.095, 0.105], sectionWidth: [0.125, 0.135], sectionDepth: [0.155, 0.165] } satisfies Record<string, [number, number]>;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

function band(name: keyof typeof WAG3, measure: (beam: Extract<ReturnType<typeof createBalanceBeamArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"]) => number) {
  return { name, minimum: WAG3[name][0], maximum: WAG3[name][1], source: "WAG 3 §2.1", measure: (s: number): number => measure(requireArchetypeFixture(createBalanceBeamArchetype({}, s))) };
}

describe("createBalanceBeamArchetype", (): void => {
  test("draws the beam's length, height and section across the WAG norms", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        band("length", (beam) => archetypeExtent(beam, "z", ["beam"]).size),
        band("height", (beam) => archetypeExtent(beam, "y", ["beam"]).high),
        band("sectionWidth", (beam) => archetypeExtent(beam, "x", ["beam"]).size),
        band("sectionDepth", (beam) => archetypeExtent(beam, "y", ["beam"]).size),
        band("width", (beam) => {
          const width: number | undefined = beam.affordance("surface").width;
          assert(width !== undefined, "surface width");
          return width;
        }),
      ]),
      [],
    );
  });

  test("bulges the section to its widest at mid-depth, narrower at the top and the bottom", (): void => {
    const beam = requireArchetypeFixture(createBalanceBeamArchetype({ width: 0.1, sectionWidth: 0.13, sectionDepth: 0.16, height: 1.25 }, 1));
    near(archetypeExtent(beam, "x", ["beam"]).size, 0.13, "widest section");
    near(archetypeExtent(beam, "y", ["beam"]).low, 1.25 - 0.16, "underside");
    const surface = beam.affordance("surface");
    assert.deepEqual(surface.frame.translation, { x: 0, y: 1.25, z: 0 });
    assert.equal(surface.width, 0.1);
  });

  test("carries the beam on two stands whose feet reach the floor, inside the base", (): void => {
    const beam = requireArchetypeFixture(createBalanceBeamArchetype({ sectionDepth: 0.16, height: 1.25 }, 2));
    for (const name of ["front", "back"]) {
      near(archetypeExtent(beam, "y", [`foot-${name}`]).low, 0, `${name} foot on the floor`);
      near(archetypeExtent(beam, "y", [`stand-${name}`]).low, archetypeExtent(beam, "y", [`foot-${name}`]).high, `${name} stand on its foot`);
      near(archetypeExtent(beam, "y", [`stand-${name}`]).high, archetypeExtent(beam, "y", ["beam"]).low, `${name} stand under the beam`);
    }
  });

  test("refuses a length off the norm", (): void => {
    assertArchetypeRefused(createBalanceBeamArchetype({ length: 4 }, 1));
  });
});
