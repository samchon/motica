import { throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { continueSeamStations } from "../internal/seam-station/continueSeamStations";
import { readMissingGeometryRefusal } from "../internal/test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import {
  AutoMovieEngineNaturalSpline,
  AutoMovieEngineSeamStation,
  AutoMovieEngineStationHermite,
} from "../index";

describe("AutoMovieEngineSeamStation", (): void => {
  /**
   * `AutoMovieEngineSeamStation` is the station rule along a chain: `curvatures`
   * and `slopes` are the natural cubic spline's second and first derivatives at
   * the stations for every column, `continuous` puts them on a chain's layers
   * except the kept ones, and `copy` signs a shared owner layer into a
   * neighbour's station direction.
   *
   * Fixture: stations 0, 1, 3, 4 with columns (0, 2, 1, 3) and the constant 1,
   * the same knots `AutoMovieEngineNaturalSpline` reads independently.
   *
   * Scenarios:
   *
   * 1. The first column's curvatures are (0, -3.75, 3.75, 0) and its slopes the
   *    natural spline's derivatives at each station within 1e-12; the constant
   *    column's are all 0.
   * 2. `continuous` of a four-layer chain at those stations (mm) gives each layer
   *    those slopes and curvatures; a kept layer keeps its own, and a kept layer
   *    without curvatures is refused.
   * 3. `copy` with factor -1 negates the first derivatives and keeps the second; an
   *    unframed owner's plane is the horizontal plane at its station; an owner
   *    without jets is refused.
   * 4. `flat` and `unflat` are inverse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names natural spline derivatives, protected layers, signed frame copying and flattened values.
   * @evidence contracts/development/testing.md#behavioral-verification Computes the station derivatives, reapplies them to authored layers and tests the reverse direction, absent jets and data conversion.
   * @evidence contracts/development/testing.md#independent-expectations The four stated knots give natural end curvatures zero and interior values ±3.75. Reversing coordinate direction changes first-derivative sign and preserves second derivatives.
   */
  test("`AutoMovieEngineSeamStation` is the station rule along a chain", (): void => {
    const t: number[] = [0, 1, 3, 4];
    const values: number[][] = [
      [0, 1],
      [2, 1],
      [1, 1],
      [3, 1],
    ];
    function near(
      a: readonly number[],
      b: readonly number[],
      e: number = 1e-12,
    ): boolean {
      return a.every((x: number, i: number): boolean => Math.abs(x - b[i]!) <= e);
    }
    const spline = AutoMovieEngineNaturalSpline.create(t, [0, 2, 1, 3]);

    // 1.
    const M: number[][] = AutoMovieEngineSeamStation.curvatures(t, values);
    assert.ok(near(
        M.map((r) => r[0]!),
        [0, -3.75, 3.75, 0],
      ) && M.every((r) => r[1] === 0), "curvatures");
    const S: number[][] = AutoMovieEngineSeamStation.slopes(t, values, M);
    assert.ok(near(
        S.map((r) => r[0]!),
        t.map(
          (x: number): number =>
            AutoMovieEngineNaturalSpline.derivative(spline, x)[0],
        ),
      ) && S.every((r) => Math.abs(r[1]!) <= 1e-15), "slopes");

    // 2.
    function layer(y: number, c: number[]): IAutoMovieLoftChain.ILayer {
      return {
        y,
        coefficients: c,
        slopes: [0, 0],
      };
    }
    const chain: IAutoMovieLoftChain = {
      name: "seam",
      basis: "spline",
      order: 1,
      rule: "polar",
      samples: 1,
      layers: t.map((y: number, k: number): IAutoMovieLoftChain.ILayer =>
        layer(y, values[k]!),
      ),
    };
    const solved: IAutoMovieLoftChain =
      AutoMovieEngineSeamStation.continuous(chain);
    assert.ok(solved.layers.every(
        (l, k: number): boolean =>
          near(l.slopes, S[k]!) && near(l.curvatures!, M[k]!),
      ), "continuous");
    const own: IAutoMovieLoftChain.ILayer = {
      ...layer(1, values[1]!),
      slopes: [9, 9],
      curvatures: [7, 7],
    };
    const kept: IAutoMovieLoftChain = requireGeometryValue(continueSeamStations(
      {
        ...chain,
        layers: [chain.layers[0]!, own, chain.layers[2]!, chain.layers[3]!],
      },
      [1],
    ));
    assert.deepEqual([kept.layers[1]!.slopes, kept.layers[1]!.curvatures], [
        [9, 9],
        [7, 7],
      ], "kept");
    assert.match(
      readMissingGeometryRefusal(continueSeamStations(chain, [1])),
      /Kept layer 1 of seam carries no curvatures/,
      "kept bare",
    );

    // 3.
    const frame = {
      origin: [1, 2, 3],
      u: [4, 5, 6],
      v: [7, 8, 9],
    } satisfies IAutoMovieLoftChain.ILayer["frameSlopes"];
    const owner: IAutoMovieLoftChain.ILayer = {
      y: 5,
      coefficients: [1, 2],
      slopes: [3, -4],
      curvatures: [5, 6],
      frameSlopes: frame,
      frameCurvatures: frame,
    };
    const copied = AutoMovieEngineSeamStation.copy(owner, -1);
    assert.deepEqual([
        copied.slopes,
        copied.curvatures,
        copied.frameSlopes,
        copied.frameCurvatures,
        copied.plane,
      ], [
        [-3, 4],
        [5, 6],
        [-1, -2, -3, -4, -5, -6, -7, -8, -9],
        [1, 2, 3, 4, 5, 6, 7, 8, 9],
        [0, 5, 0, 1, 0, 0, 0, 0, 1],
      ], "copy");
    assert.ok(throwsError(
        (): unknown => AutoMovieEngineSeamStation.copy(layer(5, [1, 2]), 1),
        "carries no jets",
      ), "no jets");

    // 4.
    assert.deepEqual(AutoMovieEngineStationHermite.unflat(
        AutoMovieEngineStationHermite.flat(frame),
      ), frame, "flat");
  });
});
