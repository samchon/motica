import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeShowcase } from "../../furniture/AutoMovieArchetypeShowcase";
import { createShowcaseArchetype } from "./createShowcaseArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const POUND: number = 0.45359237;

test("keeps each model's measured case, counter edge and mass together", (): void => {
  // Each case is the model's width, 38 in tall and 20 in deep; the counter edge
  // runs along its top front.
  for (const [model, inches, pounds] of [
    ["PW/SC482", 48, 170],
    ["PW/SC702", 70, 190],
  ] satisfies [AutoMovieArchetypeShowcase.Model, number, number][]) {
    const item = requireArchetypeFixture(createShowcaseArchetype({ model }));
    const box = item.shapes().find((shape) => shape.id === "case");
    assert.ok(box?.kind === "box", model);
    const half = box.halfExtents;
    assert.ok(Math.hypot(half.x - (inches * INCH) / 2, half.y - 19 * INCH, half.z - 10 * INCH) <= 1e-9, model);
    const edge = item.affordance("edge").frame.translation;
    assert.ok(Math.hypot(edge.x, edge.y - 38 * INCH, edge.z - 10 * INCH) <= 1e-9, model);
    assert.ok(Math.abs(item.properties.mass - pounds * POUND) <= 1e-9, model);
  }
});
