import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";
import { createTorchArchetype } from "./createTorchArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createTorchArchetype", (): void => {
  test("stands a 2-cell D torch on its tail: a 214 mm barrel under a 40 mm head 57 mm across", (): void => {
    // Maglite 2-cell D: 254 mm long, 39.67 mm barrel, 674 g.
    const torch = requireArchetypeFixture(createTorchArchetype({ model: "twoCellD" }));
    cylinder(torch.parts, "barrel", 0.03967 / 2, 0.214, { x: 0, y: 0.107, z: 0 });
    cylinder(torch.parts, "head", 0.0285, 0.04, { x: 0, y: 0.234, z: 0 });
    assert.equal(torch.properties.mass, 0.674);
  });

  test("grips the barrel at its middle, shines from the head's face and presses the switch 2 cm under the head", (): void => {
    const torch = requireArchetypeFixture(createTorchArchetype({ model: "threeCellD" }));
    // 313 mm long, so the barrel is 273 mm.
    const grip = torch.affordance("grip");
    near(grip.frame.translation, { x: 0, y: 0.1365, z: 0 });
    assert.ok(Math.abs((grip.length ?? NaN) - 0.273) <= 1e-12);
    assert.equal(grip.aperture, 0.03967);
    near(torch.affordance("lens").frame.translation, { x: 0, y: 0.313, z: 0 });
    const button = torch.affordance("switch");
    near(button.frame.translation, { x: 0, y: 0.253, z: 0.03967 / 2 });
    assert.equal(button.travel, 0.002);
  });
});

function cylinder(parts: readonly IAutoMovieModelPart[], id: string, radius: number, height: number, centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder", id);
  assert.ok(Math.abs(part.geometry.shape.radius - radius) <= 1e-12, id);
  assert.ok(Math.abs(part.geometry.shape.height - height) <= 1e-12, id);
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}

describe("createTorchArchetype models", (): void => {
  /** Maglite's two torches read. */
  const MAGLITE: string = "Maglite 2-Cell and 3-Cell D LED";

  test("draws one of Maglite's two torches whole for every seed", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "torch length", minimum: 0.254, maximum: 0.313, source: MAGLITE, measure: (s) => archetypeExtent(requireArchetypeFixture(createTorchArchetype({}, s)), "y").size },
        { name: "torch mass", minimum: 0.674, maximum: 0.856, source: MAGLITE, measure: (s) => requireArchetypeFixture(createTorchArchetype({}, s)).body.mass },
      ]),
      [],
    );
  });

  test("shines each model up its length from the head's top and grips it along the barrel below", (): void => {
    for (const [model, length, mass] of [
      ["twoCellD", 0.254, 0.674],
      ["threeCellD", 0.313, 0.856],
    ] as const) {
      const torch = requireArchetypeFixture(createTorchArchetype({ model }));
      const grip = torch.affordance("grip");
      const lens = torch.affordance("lens");
      const head = archetypeExtent(torch, "y", ["head"]);
      assert.ok(Math.abs(archetypeExtent(torch, "y").size - length) <= 1e-9, `${model} length`);
      assert.ok(Math.abs(torch.body.mass - mass) <= 1e-9, `${model} mass`);
      assert.ok(Math.abs(archetypeExtent(torch, "x", ["head"]).size - 0.057) <= 1e-9, `${model} head`);
      assert.ok(Math.abs(lens.frame.translation.y - head.high) <= 1e-9, `${model} lens on the head's top`);
      assert.ok(Math.abs(AutoMovieArchetypeFrame.axis(lens.frame, "y").y - 1) <= 1e-12, `${model} beam up`);
      assert.ok(grip.frame.translation.y <= head.low, `${model} grip below the head`);
      assert.ok(Math.abs(Math.abs(AutoMovieArchetypeFrame.axis(grip.frame, "x").y) - 1) <= 1e-12, `${model} grip along the barrel`);
    }
  });

  test("refuses a length the author fixes, since it is a model's own figure", (): void => {
    assertArchetypeRefused(createTorchArchetype({ length: 0.254 }), { axis: "length" });
  });
});
