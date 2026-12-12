import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { describe, test } from "vitest";
import type { Direction } from "./Direction";
import { towards } from "./towards";

describe("towards", () => {
  test("reads the unit radial and its quarter turn of a 3-4-5 point", () => {
    const at: Direction = requireGeometryValue(towards([3, 4]));
    assert.deepEqual(at.p, [3, 4]);
    assert.deepEqual(at.radial, [0.6, 0.8]);
    assert.deepEqual(at.turn, [-0.8, 0.6]);
  });

  test("copies the point instead of aliasing it", () => {
    const point: [number, number] = [0, 2];
    const at: Direction = requireGeometryValue(towards(point));
    point[0] = 9;
    assert.deepEqual(at.p, [0, 2]);
  });

  test("refuses the origin, which has no direction", () => {
    assert.match(readGeometryRefusal(towards([0, -0])), /no positive norm/);
  });
});
