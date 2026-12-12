import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { readHumanMouthRimSides } from "./readHumanMouthRimSides";

describe("readHumanMouthRimSides", (): void => {
  /**
   * @evidence contracts/development/testing.md#independent-expectations A repeated band clock leaves one column without a partner. The host edges still determine the lips.
   * @evidence contracts/development/testing.md#behavioral-verification Read the same chart with an incomplete clock cycle and an intact host cycle.
   */
  test("an incomplete clock cycle cannot drive a crease", (): void => {
    const coordinates: number[] = [
      0, 1, 0, 0, 0, 1, 0, -1, 0, 0, 0, -1,
      1, 1, 0, 1, 1, Math.PI / 2, 1, 1, Math.PI, 1, 1, Math.PI,
    ];
    const indices: number[] = [];
    for (let a: number = 0; a < 4; ++a) {
      const b: number = (a + 1) % 4;
      indices.push(a, b, a + 4, b, b + 4, a + 4);
    }
    const crease: Map<number, number> = new Map();
    const sides: Int8Array = readHumanMouthRimSides(indices, coordinates, ["trunk", "band.mouth"], crease);
    assert.deepEqual([...sides.subarray(0, 4)], [1, 1, -1, 1]);
    assert.equal(crease.size, 0);
  });

  test("names a rim vertex's lip by the band clocks it shares triangles with", (): void => {
    const owners: string[] = ["trunk", "band.mouth"];
    // [owner, station, phase]: two rim vertices, the band's vertices near clock
    // 0 and near clock pi, and a trunk vertex off the rim.
    const coordinates: number[] = [
      [0, 0, 0],
      [0, 0, 0],
      [1, 1, -0.1],
      [1, 1, 0.1],
      [1, 1, Math.PI - 0.1],
      [1, 1, Math.PI + 0.1],
      [0, 5, 0],
    ].flat();
    const indices: number[] = [0, 2, 3, 1, 4, 5, 0, 1, 6];
    assert.deepEqual([...readHumanMouthRimSides(indices, coordinates, owners)], [1, -1, 0, 0, 0, 0, 0]);
  });

  test("names no side without a band", (): void => {
    assert.deepEqual([...readHumanMouthRimSides([0, 1, 2], [0, 0, 0, 0, 1, 0, 0, 1, 1], ["trunk"])], [0, 0, 0]);
  });
});
