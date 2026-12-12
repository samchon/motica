import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createCord } from "./createCord";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: number | undefined, expected: number, label: string): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) < 1e-12, `${label}: ${actual} is not ${expected}`);
}

function nearVector(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
  near(actual.x, expected.x, `${label}.x`);
  near(actual.y, expected.y, `${label}.y`);
  near(actual.z, expected.z, `${label}.z`);
}

test("lays each line straight along X on the floor at its bands' middles, held at both ends round its diameter", (): void => {
  for (const { model, length, diameter, linearMass, grip } of [
    { model: "rope", length: 9, diameter: 0.02, linearMass: 0.25, grip: "power" },
    { model: "lace", length: 1.2, diameter: 0.0035, linearMass: 0.00175, grip: "precision" },
  ] as const) {
    const line = requireArchetypeFixture(createCord({ model }));
    const published = line.record;
    assert.ok(published?.kind === "cord", `${model} publishes its record`);
    near(published.diameter, diameter, `${model} diameter`);
    near(published.linearMass, linearMass, `${model} linear mass`);
    nearVector(published.ends.from, { x: length / 2, y: diameter / 2, z: 0 }, `${model} first end`);
    nearVector(published.ends.to, { x: -length / 2, y: diameter / 2, z: 0 }, `${model} second end`);
    for (const { id, end, out } of [
      { id: "firstEnd", end: published.ends.from, out: 1 },
      { id: "secondEnd", end: published.ends.to, out: -1 },
    ] as const) {
      const handle: IAutoMovieAffordance = line.affordance(id);
      assert.equal(handle.kind, "handle");
      assert.equal(handle.grip, grip);
      nearVector(handle.frame.translation, end, `${model} ${id}`);
      nearVector(AutoMovieArchetypeFrame.axis(handle.frame, "x"), { x: out, y: 0, z: 0 }, `${model} ${id} +X`);
      near(handle.aperture, diameter, `${model} ${id} aperture`);
    }
  }
});

test("refuses a dimension outside its model's band", (): void => {
  assertArchetypeRefused(createCord({ model: "lace", length: 3 }), { axis: "length" });
});
