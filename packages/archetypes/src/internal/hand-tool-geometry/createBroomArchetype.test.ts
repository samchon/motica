import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { LONG_IMPLEMENT_DRAW_HEAD_WIDTH } from "./LONG_IMPLEMENT_DRAW_HEAD_WIDTH";
import { createBroomArchetype } from "./createBroomArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("stands an 8 cm bristle head on the ground and the shaft up to the drawn length", (): void => {
  for (const seed of [0, 1, 2]) {
    const broom = requireArchetypeFixture(createBroomArchetype({}, seed));
    const head = archetypeExtent(broom, "y", ["head"]);
    close(head.low, 0, `ground ${seed}`);
    close(head.high, 0.08, `head ${seed}`);
    close(archetypeExtent(broom, "x", ["head"]).size, LONG_IMPLEMENT_DRAW_HEAD_WIDTH, `width ${seed}`);
    close(archetypeExtent(broom, "y").high, figure(broom.dimensions, "length"), `length ${seed}`);
    close(archetypeExtent(broom, "x", ["shaft"]).size, figure(broom.dimensions, "shaftDiameter"), `shaft ${seed}`);
    close(broom.body.mass, figure(broom.dimensions, "mass"), `mass ${seed}`);
  }
});

test("sweeps with the head's full width and holds the bare shaft above it", (): void => {
  const broom = requireArchetypeFixture(createBroomArchetype({}, 1));
  assert.equal(broom.affordance("face").width, LONG_IMPLEMENT_DRAW_HEAD_WIDTH);
  close(broom.affordance("shaft").length ?? NaN, figure(broom.dimensions, "length") - 0.08, "shaft length");
});
