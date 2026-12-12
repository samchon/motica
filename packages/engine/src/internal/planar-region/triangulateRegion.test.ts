import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMoviePlanarRegion,
  IAutoMovieProfilePoint,
  IAutoMovieRegionTriangulation,
} from "@automovie/interface";

import { triangulateRegion } from "./triangulateRegion";

/** Triangulate a region as the public reader does. */
function triangulate(
  region: IAutoMoviePlanarRegion,
  label: string = "polygon",
): IAutoMovieRegionTriangulation {
  const result = triangulateRegion(region.outer, region.holes ?? [], label);
  assert.ok(result.success);
  return result.value;
}

describe("triangulateRegion", () => {
  test("canonicalizes winding without losing original vertex indices", () => {
    const outer = square(0, 4);
    const hole = square(1, 2);
    const plan = triangulate({ outer, holes: [hole] });
    assert.deepEqual(plan.sourceIndices, [0, 1, 2, 3, 7, 6, 5, 4]);
    assert.deepEqual(plan.points, [...outer, ...[...hole].reverse()]);
    assert.deepEqual(plan.rings, [{ start: 0, count: 4 }, { start: 4, count: 4 }]);
    assert.equal(plan.area, 15);
    checkCoveredArea(plan, 15);
    plan.points[0]!.x = 999;
    assert.deepEqual(outer, square(0, 4));
    assert.deepEqual(hole, square(1, 2));
    assert.deepEqual(triangulate({ outer, holes: [hole] }).points, [
      ...outer, ...[...hole].reverse(),
    ]);
  });

  test("keeps separate source ranges for two holes with opposite input winding", () => {
    const outer = square(-4, 4);
    const first = [p(-3, -1), p(-1, -1), p(-2, 1)];
    const second = [p(1, -1), p(1, 1), p(3, 1), p(3, -1)];
    const clockwise = [...outer].reverse();
    const plan = triangulate({ outer: clockwise, holes: [first, second] });
    assert.deepEqual(plan.sourceIndices, [3, 2, 1, 0, 6, 5, 4, 7, 8, 9, 10]);
    assert.deepEqual(plan.rings, [
      { start: 0, count: 4 }, { start: 4, count: 3 }, { start: 7, count: 4 },
    ]);
    assert.deepEqual(plan.points, [...outer, ...[...first].reverse(), ...second]);
    checkCoveredArea(plan, 58);
    assert.deepEqual(triangulate({ outer: first }).triangles, [0, 1, 2]);
    assert.deepEqual(triangulate({ outer, holes: [] }).sourceIndices, [0, 1, 2, 3]);
  });

  test("keeps one canonical layout, source identities and triangles for every input winding", () => {
    const rings = [square(-4, 4), [p(-3, -1), p(-1, -1), p(-2, 1)], [p(1, -1), p(1, 1), p(3, 1), p(3, -1)]];
    const before = structuredClone(rings);
    const canonical = [...rings[0]!, ...[...rings[1]!].reverse(), ...rings[2]!];
    const normal = triangulate({ outer: rings[0]!, holes: rings.slice(1) });
    for (let mask: number = 0; mask < 8; ++mask) {
      const input = rings.map((ring, at) => ((mask >> at) & 1) === 0 ? [...ring] : [...ring].reverse());
      const plan = triangulate({ outer: input[0]!, holes: input.slice(1) });
      assert.deepEqual(plan.sourceIndices, [
        ...((mask & 1) === 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]),
        ...((mask & 2) === 0 ? [6, 5, 4] : [4, 5, 6]),
        ...((mask & 4) === 0 ? [7, 8, 9, 10] : [10, 9, 8, 7]),
      ]);
      // Each source index addresses its own input corner.
      assert.deepEqual(plan.sourceIndices.map((id: number) => input.flat()[id]), canonical);
      assert.deepEqual(plan.points, canonical);
      assert.deepEqual(plan.rings, [{ start: 0, count: 4 }, { start: 4, count: 3 }, { start: 7, count: 4 }]);
      assert.deepEqual(plan.triangles, normal.triangles);
      checkCoveredArea(plan, 58);
      plan.points[0]!.x = 999;
      plan.rings[0]!.start = 999;
      assert.deepEqual(rings, before);
    }
    assert.deepEqual(triangulate({ outer: rings[0]!, holes: rings.slice(1) }), normal);
  });

  test("retains deterministic square triangulation after a large translation", () => {
    const translated = square(1e12, 1e12 + 1).reverse();
    const plan = triangulate({ outer: translated });
    assert.equal(plan.area, 1);
    assert.deepEqual(plan.sourceIndices, [3, 2, 1, 0]);
    assert.deepEqual(plan.triangles, [3, 0, 1, 1, 2, 3]);
    checkCoveredArea(plan, 1);
  });

  test("triangulates a straight corner without emitting a zero-area triangle", () => {
    const region = triangulate({
      outer: [p(1, 0), p(2, 0), p(2, 2), p(0, 2), p(0, 0)],
    });
    assert.equal(region.triangles.length, 9);
    checkCoveredArea(region, 4);
  });
});

function p(x: number, y: number): IAutoMovieProfilePoint {
  return { x, y };
}

function square(low: number, high: number): IAutoMovieProfilePoint[] {
  return [p(low, low), p(high, low), p(high, high), p(low, high)];
}

function checkCoveredArea(plan: IAutoMovieRegionTriangulation, area: number): void {
  let sum = 0;
  for (let i = 0; i < plan.triangles.length; i += 3) {
    const a = plan.points[plan.triangles[i]!]!;
    const b = plan.points[plan.triangles[i + 1]!]!;
    const c = plan.points[plan.triangles[i + 2]!]!;
    const signed = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
    assert.ok(signed > 0, "triangle has positive winding and area");
    sum += signed;
  }
  assert.ok(Math.abs(sum - area) <= 1e-12);
}
