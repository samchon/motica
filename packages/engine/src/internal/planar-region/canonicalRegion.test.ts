import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { canonicalRegion } from "./canonicalRegion";

const p = (x: number, y: number) => ({ x, y });

describe("canonicalRegion", () => {
  test("winds the outer ring counter-clockwise and each hole clockwise, mapping corners back", () => {
    // A clockwise 4 x 4 square with a counter-clockwise 1 x 1 hole.
    const outer = [p(0, 0), p(0, 4), p(4, 4), p(4, 0)];
    const hole = [p(1, 1), p(2, 1), p(2, 2), p(1, 2)];
    const admitted = canonicalRegion(outer, [hole], "plate");
    assert.ok(admitted.success);
    const region = admitted.value;
    assert.deepEqual(region.rings, [{ start: 0, count: 4 }, { start: 4, count: 4 }]);
    assert.deepEqual(region.points, [p(4, 0), p(4, 4), p(0, 4), p(0, 0), p(1, 2), p(2, 2), p(2, 1), p(1, 1)]);
    // Reversal maps corner k to corner size - 1 - k within its ring.
    assert.deepEqual(region.sourceIndices, [3, 2, 1, 0, 7, 6, 5, 4]);
    assert.equal(region.area, 16 - 1);
  });

  test("keeps rings already canonical and copies their points", () => {
    const outer = [p(0, 0), p(3, 0), p(3, 2), p(0, 2)];
    const admitted = canonicalRegion(outer, [], "tile");
    assert.ok(admitted.success);
    const region = admitted.value;
    assert.deepEqual(region.points, outer);
    assert.notEqual(region.points[0], outer[0]);
    assert.deepEqual([region.sourceIndices, region.area], [[0, 1, 2, 3], 6]);
  });

  test("refuses an invalid region with the planar region's diagnostic", () => {
    const rejected = canonicalRegion([p(0, 0), p(1, 0)], [], "sliver");
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.equal(rejected.errors[0]?.path, "$input.outer");
    assert.match(rejected.errors[0]!.reason, /sliver/);
  });
});
