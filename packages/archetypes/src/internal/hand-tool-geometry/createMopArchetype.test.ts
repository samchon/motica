import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { LONG_IMPLEMENT_DRAW_HEAD_WIDTH } from "./LONG_IMPLEMENT_DRAW_HEAD_WIDTH";
import { MOP_PAD } from "./MOP_PAD";
import { createMopArchetype } from "./createMopArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("lays the pad on the ground and the shaft up to the drawn length", (): void => {
  for (const seed of [0, 1, 2]) {
    const mop = requireArchetypeFixture(createMopArchetype({}, seed));
    const pad = archetypeExtent(mop, "y", ["head"]);
    close(pad.low, 0, `ground ${seed}`);
    close(pad.high, MOP_PAD, `pad ${seed}`);
    close(archetypeExtent(mop, "x", ["head"]).size, LONG_IMPLEMENT_DRAW_HEAD_WIDTH, `width ${seed}`);
    close(archetypeExtent(mop, "z", ["head"]).size, 0.12, `depth ${seed}`);
    close(archetypeExtent(mop, "y").high, figure(mop.dimensions, "length"), `length ${seed}`);
    close(mop.body.mass, figure(mop.dimensions, "mass"), `mass ${seed}`);
  }
});

test("pushes with the upper hand at 0.73 and the lower at 0.53 of the clear shaft", (): void => {
  for (const seed of [0, 1]) {
    const mop = requireArchetypeFixture(createMopArchetype({}, seed));
    const clear: number = figure(mop.dimensions, "length") - MOP_PAD;
    for (const [id, share] of [
      ["upperGrip", 0.73],
      ["lowerGrip", 0.53],
    ] satisfies ["upperGrip" | "lowerGrip", number][]) {
      const grip: IAutoMovieAffordance = mop.affordance(id);
      near(grip.frame.translation, { x: 0, y: MOP_PAD + share * clear, z: 0 });
      near(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: -1 });
      assert.equal(grip.grip, "power");
      close(grip.aperture ?? NaN, figure(mop.dimensions, "shaftDiameter"), `${id} aperture`);
    }
  }
});
