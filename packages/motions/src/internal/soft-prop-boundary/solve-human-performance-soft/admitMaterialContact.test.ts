import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";


import { admitMaterialContact } from "./admitMaterialContact";

describe("admitMaterialContact", () => {
  const SITE: number = AutoMovieEngineFilmTolerance.SITE;
  // Particle 1 sits at the origin; particles 0 and 2 are far from it.
  const positions: Float64Array = new Float64Array([9, 8, 7, 0, 0, 0, -9, -9, -9]);

  test("admits the hand on the particle and on the site bound", () => {
    assert.ok(admitMaterialContact(1, positions, { x: 0, y: 0, z: 0 }).success);
    assert.ok(admitMaterialContact(1, positions, { x: 0, y: -SITE, z: 0 }).success);
  });

  test("refuses a gap beyond the site bound with its Euclidean value", () => {
    const result = admitMaterialContact(1, positions, { x: 0.6 * 2 * SITE, y: 0, z: 0.8 * 2 * SITE });
    assert.ok(!result.success);
    const error = result.errors[0];
    assert.ok(error !== undefined);
    assert.equal(error?.axis, "particle");
    assert.ok(typeof error.value === "number" && Math.abs(error.value - 2 * SITE) < 1e-12);
  });

  test("reads the selected particle's own triple", () => {
    const result = admitMaterialContact(0, positions, { x: 0, y: 0, z: 0 });
    assert.ok(!result.success);
    const value: unknown = result.errors[0]?.value;
    assert.ok(typeof value === "number" && Math.abs(value - Math.hypot(9, 8, 7)) < 1e-12);
  });
});
