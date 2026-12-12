import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { prepareRecoveryAnnularChart } from "./prepareRecoveryAnnularChart";

describe("prepareRecoveryAnnularChart", (): void => {
  /** A planar annulus with four equal radial edges and an area of 12 square millimetres. */
  const verticesMm: [number, number, number][] = [
    [-2, -2, 0], [2, -2, 0], [2, 2, 0], [-2, 2, 0],
    [-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0],
  ];
  const vertexKeys: string[] = [
    "outer-a", "outer-b", "outer-c", "outer-d",
    "inner-a", "inner-b", "inner-c", "inner-d",
  ];
  const triangles: [number, number, number][] = [
    [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ];

  test("opens the annulus at its nearest admitted anchor and represents both seam banks", (): void => {
    for (const order of [triangles, [...triangles].reverse()]) {
      const chart = requireRecoveryValue(prepareRecoveryAnnularChart({
        verticesMm,
        vertexKeys,
        triangles: order,
        before: [0, 1, 2, 3],
        after: [4, 7, 6, 5],
      }));
      // Every radial edge has length sqrt(2); the first physical key wins the tie.
      assert.deepStrictEqual(chart.seam, [0, 4]);
      assert.equal(chart.seamLengthMm, Math.SQRT2);
      assert.deepStrictEqual(chart.vertexKeys.slice(8), ["outer-a", "inner-a"]);
      assert.deepStrictEqual(chart.sides, [
        [0, 1, 2, 3, 8],
        [8, 9],
        [4, 5, 6, 7, 9],
        [0, 4],
      ]);
    }
  });
});
