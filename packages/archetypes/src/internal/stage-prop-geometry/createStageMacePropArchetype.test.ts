import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageMacePropArchetype } from "./createStageMacePropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("caps the shaft with a ball 11.5% of the height across in radius, its top at the height", (): void => {
  for (const height of [0.7, 1.4]) {
    const mace = requireArchetypeFixture(createStageMacePropArchetype(height === 0.7 ? {} : { height }));
    const ball = mace.parts.find((candidate): boolean => candidate.id === "ornament");
    if (ball?.geometry.type !== "primitive" || ball.geometry.shape.type !== "sphere" || ball.transform === null) assert.fail("ornament");
    assert.ok(Math.abs(ball.geometry.shape.radius - 0.115 * height) <= 1e-15);
    assert.ok(Math.abs(ball.transform.translation.y + ball.geometry.shape.radius - height) <= 1e-15);
  }
});
