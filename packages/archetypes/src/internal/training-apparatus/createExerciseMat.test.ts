import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createExerciseMat } from "./createExerciseMat";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
const POUND: number = 0.45359237;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createExerciseMat", (): void => {
  test("builds the Manduka PRO at each listed length with its listed mass, 66 cm wide and 6 mm thick", (): void => {
    // Manduka PRO 6 mm: 71 in at 3.4 kg, 85 in at 4.3 kg, 26 in (66 cm) wide.
    for (const [size, length, mass] of [["71in", 71 * INCH, 3.4], ["85in", 85 * INCH, 4.3]] satisfies ["71in" | "85in", number, number][]) {
      const mat = requireArchetypeFixture(createExerciseMat({ kind: "yoga", size }, 1));
      near(archetypeExtent(mat, "z").size, length, `${size} length`);
      near(archetypeExtent(mat, "x").size, 0.66, `${size} width`);
      near(archetypeExtent(mat, "y").size, 0.006, `${size} thickness`);
      assert.equal(mat.body.mass, mass);
      assert.equal(mat.name, `yoga mat ${size}`);
    }
  });

  test("draws the gym mat across its two read listings, half an inch thick at 2.2 lb", (): void => {
    // Amazon Basics 1/2 in mat: 74 x 24 in, its black variant 73.2 x 24.3 in.
    assert.deepEqual(
      archetypeBandSweep([
        { name: "gym mat length", minimum: 73.2 * INCH, maximum: 74 * INCH, source: "Amazon Basics", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createExerciseMat({ kind: "gym" }, s)), "z").size },
        { name: "gym mat width", minimum: 24 * INCH, maximum: 24.3 * INCH, source: "Amazon Basics", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createExerciseMat({ kind: "gym" }, s)), "x").size },
      ]),
      [],
    );
    const mat = requireArchetypeFixture(createExerciseMat({ kind: "gym" }, 2));
    near(archetypeExtent(mat, "y").size, 0.5 * INCH, "thickness");
    near(mat.body.mass, 2.2 * POUND, "mass");
    assert.equal(mat.name, "gym mat");
  });

  test("lies on the floor centred over the origin and offers its top as the surface", (): void => {
    const mat = requireArchetypeFixture(createExerciseMat({ kind: "yoga", size: "71in" }, 3));
    near(archetypeExtent(mat, "y").low, 0, "on the floor");
    near(archetypeExtent(mat, "x").low + archetypeExtent(mat, "x").high, 0, "centred across");
    near(archetypeExtent(mat, "z").low + archetypeExtent(mat, "z").high, 0, "centred along");
    const surface = mat.affordance("surface");
    assert.deepEqual(surface.frame.translation, { x: 0, y: 0.006, z: 0 });
    assert.equal(surface.width, 0.66);
    assert(surface.depth !== undefined, "surface depth");
    near(surface.depth, 71 * INCH, "surface depth");
  });

  test("refuses a dimension outside the kind's band", (): void => {
    assertArchetypeRefused(createExerciseMat({ kind: "yoga", thickness: 0.01 }, 1));
    assertArchetypeRefused(createExerciseMat({ kind: "gym", width: 0.5 }, 1));
  });
});
