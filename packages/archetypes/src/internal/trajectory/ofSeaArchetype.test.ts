import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeSea } from "../../core/AutoMovieArchetypeSea";
import { ofSeaArchetype } from "./ofSeaArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** 128 ulps of unit-scale work. */
const ROUNDING: number = 128 * Number.EPSILON;
/** Standard gravity, m/s^2 (CGPM 1901). */
const G: number = 9.80665;

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= ROUNDING, `Expected ${expected}, got ${actual}`);
}

describe("ofSeaArchetype", (): void => {
  test("gives calm water no components, a flat surface and zero slope", (): void => {
    const sea: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 0, heading: 45, seed: 1 }));
    assert.deepEqual(sea.components, []);
    assert.deepEqual([sea.crest, sea.steepest, sea.elevation(1, 2, 3)], [0, 0, 0]);
    assert.deepEqual(sea.slope(1, 2, 3), { x: 0, z: 0 });
  });

  test("refuses a negative height and one whose spectrum is unrepresentable", (): void => {
    for (const height of [-1, Number.MIN_VALUE, Number.MAX_VALUE])
      assertArchetypeRefused(ofSeaArchetype({ height, seed: 24 }), {
        domain: "archetype",
        axis: "height",
        value: height,
      });
  });

  test("keeps deep-water dispersion and a significant height of four standard deviations", (): void => {
    const baseline: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 1, seed: 24 }));
    for (const height of [1e-180, 1, 1e180]) {
      const sea: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height, seed: 24 }));
      assert.ok(sea.components.length > 0);
      assert.equal(sea.components.length, baseline.components.length);
      for (const [index, part] of sea.components.entries()) {
        const base: AutoMovieArchetypeSea.IComponent | undefined = baseline.components[index];
        assert.ok(base, `baseline component ${index}`);
        // Froude scaling: frequency as 1/sqrt(H), wavenumber as 1/H, amplitude as H.
        near((part.frequency * Math.sqrt(height)) / base.frequency, 1);
        near((part.wavenumber * height) / base.wavenumber, 1);
        near(part.amplitude / height / base.amplitude, 1);
        // Deep water: omega^2 = g k.
        near(Math.sqrt(G * part.wavenumber) / (2 * Math.PI * part.frequency), 1);
        assert.equal(part.phase, base.phase);
      }
      // H_s = 4 sigma, sigma^2 = sum a^2 / 2; the discrete spectrum keeps it within 2 %.
      const amplitudes: number[] = sea.components.map(({ amplitude }): number => amplitude / height);
      assert.ok(Math.abs((4 * Math.hypot(...amplitudes)) / Math.SQRT2 - 1) <= 0.02);
    }
  });

  test("states the crest and steepest slope as the components' bounding sums", (): void => {
    const sea: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 2, heading: 30, seed: 7 }));
    near(sea.crest, sea.components.reduce((sum, c): number => sum + c.amplitude, 0));
    near(sea.steepest, sea.components.reduce((sum, c): number => sum + c.amplitude * c.wavenumber, 0));
    for (const [x, z, t] of [
      [0, 0, 0],
      [3, -7, 11],
      [-40, 12, 2.5],
    ] satisfies [number, number, number][]) {
      assert.ok(Math.abs(sea.elevation(x, z, t)) <= sea.crest);
      const slope = sea.slope(x, z, t);
      assert.ok(Math.hypot(slope.x, slope.z) <= sea.steepest * (1 + ROUNDING));
    }
  });

  test("wraps a heading past a full turn and varies an eastbound sea only along east", (): void => {
    const diagonal: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 1, heading: 45, seed: 1 }));
    const wrapped: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 1, heading: 405, seed: 1 }));
    assert.equal(wrapped.elevation(2, 3, 4), diagonal.elevation(2, 3, 4));
    assert.deepEqual(wrapped.slope(2, 3, 4), diagonal.slope(2, 3, 4));
    const east: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 2, heading: 90, seed: 24 }));
    const turned: AutoMovieArchetypeSea.ISea = requireArchetypeFixture(ofSeaArchetype({ height: 2, heading: 450, seed: 24 }));
    near(turned.elevation(2, -3, 1), east.elevation(2, 9, 1));
    near(turned.slope(2, -3, 1).x, east.slope(2, 9, 1).x);
    near(turned.slope(2, -3, 1).z, 0);
  });
});
