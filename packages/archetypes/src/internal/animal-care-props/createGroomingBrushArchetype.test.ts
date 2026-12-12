import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createGroomingBrushArchetype } from "./createGroomingBrushArchetype";
import { GROOMING_BRUSH_SOURCE } from "./GROOMING_BRUSH_SOURCE";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(actual[axis] - expected[axis]) < 1e-12, `${label} ${axis}: ${actual[axis]}`);
}

describe("createGroomingBrushArchetype", (): void => {
  test("draws the length, width and bristle depth of the two body brushes read", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        {
          name: "length",
          measure: (seed: number): number => archetypeExtent(requireArchetypeFixture(createGroomingBrushArchetype({}, seed)), "z").size,
          minimum: 0.17,
          maximum: 0.2,
          source: GROOMING_BRUSH_SOURCE,
        },
        {
          name: "width",
          measure: (seed: number): number => archetypeExtent(requireArchetypeFixture(createGroomingBrushArchetype({}, seed)), "x").size,
          minimum: 0.08,
          maximum: 0.085,
          source: GROOMING_BRUSH_SOURCE,
        },
        {
          name: "bristle",
          measure: (seed: number): number => archetypeExtent(requireArchetypeFixture(createGroomingBrushArchetype({}, seed)), "y", ["bristles"]).size,
          minimum: 0.025,
          maximum: 0.03,
          source: GROOMING_BRUSH_SOURCE,
        },
      ]),
      [],
    );
  });

  test("stands the bristles on the floor under a 2 cm back of 0.2 kg", (): void => {
    const brush = requireArchetypeFixture(createGroomingBrushArchetype({ bristle: 0.03 }));
    const bristles = archetypeExtent(brush, "y", ["bristles"]);
    const back = archetypeExtent(brush, "y", ["back"]);
    assert.ok(Math.abs(bristles.low) < 1e-12 && Math.abs(bristles.high - 0.03) < 1e-12, `${bristles.low} ${bristles.high}`);
    assert.ok(Math.abs(back.low - 0.03) < 1e-12 && Math.abs(back.high - 0.05) < 1e-12, `${back.low} ${back.high}`);
    assert.equal(brush.properties.mass, 0.2);
  });

  test("faces the grip up on the back's top and the bristles' face down at the floor", (): void => {
    const brush = requireArchetypeFixture(createGroomingBrushArchetype({ bristle: 0.025 }));
    const grip = brush.affordance("grip");
    near(grip.frame.translation, { x: 0, y: 0.045, z: 0 }, "grip");
    near(AutoMovieArchetypeFrame.axis(grip.frame, "y"), { x: 0, y: 1, z: 0 }, "grip out");
    assert.equal(grip.aperture, 0.02);
    const face = brush.affordance("face");
    near(face.frame.translation, { x: 0, y: 0, z: 0 }, "face");
    near(AutoMovieArchetypeFrame.axis(face.frame, "y"), { x: 0, y: -1, z: 0 }, "face out");
  });

  test("refuses a fixed dimension outside its band", (): void => {
    assertArchetypeRefused(createGroomingBrushArchetype({ length: 0.3 }), { axis: "length" });
  });
});
