import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createMirrorArchetype } from "./createMirrorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

test("draws every one of Bobrick B-290's seven glass sizes, width and height together", (): void => {
  assert.deepEqual(
    archetypeModelSweep([
      {
        name: "wall mirror size",
        measure: (seed: number): readonly number[] => {
          const face = requireArchetypeFixture(createMirrorArchetype({ kind: "wall" }, seed)).affordance("face");
          return [face.width ?? NaN, face.depth ?? NaN];
        },
        models: [
          [18, 30],
          [18, 36],
          [24, 30],
          [24, 36],
          [24, 48],
          [24, 60],
          [24, 72],
        ].map((size: number[]): number[] => size.map((n: number): number => n * INCH)),
        source: "Bobrick B-290",
      },
    ]),
    [],
  );
});

test("hangs the wall glass's bottom edge at the ADA's 40 in, its face 3/4 in off the wall", (): void => {
  const face = requireArchetypeFixture(createMirrorArchetype({ kind: "wall" }, 3)).affordance("face");
  near(face.frame.translation.y - (face.depth ?? NaN) / 2, 40 * INCH);
  near(face.frame.translation.z, 0.75 * INCH);
});

test("stands a cheval mirror at IKEA IKORNNES's 52 by 167 by 52 cm", (): void => {
  const cheval = requireArchetypeFixture(createMirrorArchetype({ kind: "cheval" }, 3));
  near(archetypeExtent(cheval, "x").size, 0.52);
  near(archetypeExtent(cheval, "y").size, 1.67);
  near(archetypeExtent(cheval, "z").size, 0.52);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
