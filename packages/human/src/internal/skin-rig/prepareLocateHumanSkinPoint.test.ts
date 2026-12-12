import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { nclose } from "@automovie/config";
import type { IAutoMovieHumanSkinPoint } from "@automovie/interface";

import { prepareLocateHumanSkinPoint } from "./prepareLocateHumanSkinPoint";

describe("prepareLocateHumanSkinPoint", (): void => {
  /**
   * @evidence contracts/development/testing.md#behavioral-verification Count triangle range reads before and across two material queries.
   * @evidence contracts/development/testing.md#independent-expectations Rendering needs no chart. The immutable triangle range is shared by both attachment points.
   */
  test("builds the chart once on the first attachment query", (): void => {
    let scans: number = 0;
    const indices: ArrayLike<number> = {
      get length(): number {
        ++scans;
        return 3;
      },
      0: 0,
      1: 1,
      2: 2,
    };
    const locate: ReturnType<typeof prepareLocateHumanSkinPoint> = prepareLocateHumanSkinPoint({
      owners: ["skin"],
      coordinates: [0, 0, 0, 0, 1, 0, 0, 0, 1],
      indices,
    });
    assert.equal(scans, 0);
    const a: IAutoMovieHumanSkinPoint = locate({ owner: "skin", station: 0, phase: 0 });
    const first: number = scans;
    assert.ok(first > 0);
    assert.deepEqual(a.weights, [1, 0, 0]);
    const b: IAutoMovieHumanSkinPoint = locate({ owner: "skin", station: 0.5, phase: 0.25 });
    assert.deepEqual(b.weights, [0.25, 0.5, 0.25]);
    assert.equal(scans, first);
  });

  test("a port keeps its boundary corners and interpolates only within the requested chart", (): void => {
    // The pocket owns both ends of the lid strip's last edge, across
    // the phase seam. Its third corner belongs to the strip itself.
    const locate: ReturnType<typeof prepareLocateHumanSkinPoint> = prepareLocateHumanSkinPoint({
      owners: ["strip", "pocket"],
      coordinates: [1, 1, 2 * Math.PI - 0.25, 0, 0, 0, 1, 1, 0.25],
      indices: [0, 1, 2],
    });
    const corner: IAutoMovieHumanSkinPoint = locate({
      owner: "strip",
      station: 0,
      phase: 0,
    });
    assert.equal(corner.weights[corner.vertices.indexOf(1)], 1);
    const edge: IAutoMovieHumanSkinPoint = locate({
      owner: "pocket",
      station: 0.9,
      phase: 0,
    });
    // The projected point bisects the edge. Allow roundoff from wrapping 2π.
    assert.equal(edge.weights[edge.vertices.indexOf(1)], 0);
    for (const v of [0, 2])
      assert.ok(nclose(edge.weights[edge.vertices.indexOf(v)]!, 0.5, 1e-13));
  });
});
