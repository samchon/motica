import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeDensity } from "../../core/AutoMovieArchetypeDensity";
import { createDumbbellArchetype } from "./createDumbbellArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function radius(model: Extract<ReturnType<typeof createDumbbellArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string): number {
  const part = model.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.geometry.type === "primitive" && part.geometry.shape.type === "cylinder", id);
  return part.geometry.shape.radius;
}

test("sizes each head to carry half the steel the handle leaves of the mass", (): void => {
  // A 0.13 m handle 30 mm across holds 7850 π 0.015² 0.13 kg; each head a cylinder 0.8 of its radius thick.
  const handle: number = AutoMovieArchetypeDensity.STEEL * Math.PI * 0.015 * 0.015 * 0.13;
  const head: number = (20 - handle) / 2;
  const expected: number = Math.cbrt(head / (AutoMovieArchetypeDensity.STEEL * Math.PI * 0.8));
  const model = requireArchetypeFixture(createDumbbellArchetype({ handle: 0.13, diameter: 0.03, mass: 20 }, 1));
  for (const id of ["head-left", "head-right"]) assert.ok(Math.abs(radius(model, id) - expected) <= 1e-12, id);
  assert.ok(Math.abs(Object.values(model.masses).reduce((sum, mass) => sum + mass, 0) - 20) <= 1e-9);
});

test("never makes a head thinner than the handle", (): void => {
  // A 1 kg dumbbell leaves each head under 0.15 kg, whose cylinder would be narrower than the handle.
  const model = requireArchetypeFixture(createDumbbellArchetype({ handle: 0.14, diameter: 0.034, mass: 1 }, 1));
  assert.equal(radius(model, "head-left"), 0.017);
});

test("refuses a mass outside its band", (): void => {
  assertArchetypeRefused(createDumbbellArchetype({ mass: 41 }, 1), { archetype: "dumbbell", axis: "mass", value: 41 });
});
