import assert from "node:assert/strict";
import { test } from "vitest";
import { bakeTerrainHeight } from "./bakeTerrainHeight";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ORIGIN = { x: 0, y: 0, z: 0 };

test("bakes a plane at the first lattice, whose bilinear cells reproduce it exactly", (): void => {
  // 10 by 6 m at a 3 m pitch: ceil(10/3) = 4 columns of 2.5 m, ceil(6/3) = 2 rows of 3 m.
  const plane = ({ x, z }: { x: number; z: number }): number => 1 + 0.5 * x - 0.25 * z;
  const field = requireArchetypeFixture(bakeTerrainHeight("parcel", ORIGIN, { width: 10, depth: 6 }, 3, 1e-9, plane));
  assert.equal(field.columns, 5);
  assert.equal(field.rows, 3);
  assert.equal(field.spacingX, 2.5);
  assert.equal(field.spacingZ, 3);
  for (let row = 0; row < field.rows; ++row)
    for (let column = 0; column < field.columns; ++column)
      assert.ok(Math.abs((field.samples[row * field.columns + column] ?? NaN) - plane({ x: 2.5 * column, z: 3 * row })) <= 1e-12, `${row} ${column}`);
});

test("halves a saddle's lattice until its bilinear error s^2 / 4 meets the tolerance, sampling each point once", (): void => {
  // On x z a cell of side s twists by s^2, so its bilinear error is s^2 / 4: 4, 1, then 0.25 <= 0.3.
  let calls: number = 0;
  const field = requireArchetypeFixture(bakeTerrainHeight("parcel", ORIGIN, { width: 8, depth: 8 }, 4, 0.3, ({ x, z }) => {
    ++calls;
    return x * z;
  }));
  assert.equal(field.spacingX, 1);
  assert.equal(field.spacingZ, 1);
  assert.equal(field.columns, 9);
  assert.equal(field.rows, 9);
  // The coarser lattices' samples are reused, so the 81 final points are each sampled once.
  assert.equal(calls, 81);
});

test("refuses a lattice past a million samples, with the advice it is given", (): void => {
  const result = bakeTerrainHeight("parcel", ORIGIN, { width: 8, depth: 8 }, 4, 1e-12, ({ x, z }) => x * z, "widen the paths");
  assert.ok(!result.success);
  assert.equal(result.value, null);
  const [error] = result.errors;
  assert.ok(error?.domain === "archetype");
  assert.equal(error.archetype, "parcel");
  assert.equal(error.axis, "samples");
  assert.deepEqual(error.feasible, { kind: "range", minimum: null, maximum: 1_000_000, unit: "samples" });
  assert.equal(error.fix, "widen the paths");
});

test("returns the original world finding when a requested lattice axis cannot advance", (): void => {
  const refused = bakeTerrainHeight(
    "offset", { ...ORIGIN, x: 2 ** 53 }, { width: 4, depth: 4 }, 1, 1e-9,
    (): never => { throw new Error("A refused lattice must not be sampled."); },
  );
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  const [error] = refused.errors;
  assert.ok(error?.domain === "constraint");
  assert.equal(error.path, "$input.spacing.x");
  assert.deepEqual(error.value, { index: 1, coordinate: 2 ** 53, origin: 2 ** 53, spacing: 1 });
});

test("reuses every coarse vertex bit-exactly across multi-level non-square refinement without re-evaluating any coordinate", (): void => {
  const seen: Set<string> = new Set();
  const origin = { x: 2, y: 0, z: -4 };
  const surface = ({ x, z }: { x: number; z: number }): number => 0.25 * x * z + 0.1 * x - 0.05 * z;
  const field = requireArchetypeFixture(bakeTerrainHeight("non-square", origin, { width: 12, depth: 6 }, 4, 0.05, (point) => {
    const key: string = `${point.x},${point.z}`;
    assert.equal(seen.has(key), false, `duplicate height evaluation at (${key})`);
    seen.add(key);
    return surface(point);
  }));
  // Initial cells: 3x2 (spacing 4x3). Error is 0.25 * sx * sz / 4 = sx*sz/16:
  // level 0: 12/16=0.75 > 0.05; level 1: 3/16=0.1875 > 0.05; level 2: 0.75/16=0.046875 <= 0.05.
  assert.equal(field.columns, 13);
  assert.equal(field.rows, 9);
  assert.equal(seen.size, field.columns * field.rows);
  for (let row: number = 0; row < field.rows; ++row)
    for (let column: number = 0; column < field.columns; ++column) {
      const actual: number = field.samples[row * field.columns + column]!;
      const expected: number = surface({
        x: origin.x + column * field.spacingX,
        z: origin.z + row * field.spacingZ,
      });
      assert.ok(Object.is(actual, expected), `row ${row} col ${column}: ${actual} vs ${expected}`);
    }
});
