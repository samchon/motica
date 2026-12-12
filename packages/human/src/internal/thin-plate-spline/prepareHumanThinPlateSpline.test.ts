import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { prepareHumanThinPlateSpline } from "./prepareHumanThinPlateSpline";

/** Eight landmarks spread through a unit cube, none four coplanar by chance. */
const SOURCE: number[][] = [
  [0, 0, 0],
  [1, 0.1, 0.2],
  [0.1, 1, 0.3],
  [0.2, 0.3, 1],
  [0.9, 0.8, 0.1],
  [0.7, 0.2, 0.9],
  [0.3, 0.9, 0.8],
  [0.6, 0.5, 0.4],
];

const near = (
  a: readonly number[],
  b: readonly number[],
  tolerance: number,
): boolean =>
  a.every((x: number, i: number): boolean => Math.abs(x - b[i]!) <= tolerance);

describe("prepareHumanThinPlateSpline", (): void => {
  test("identical landmark sets give the identity and a unit affine part", (): void => {
    const spline = prepareHumanThinPlateSpline(SOURCE, SOURCE);
    const point: number[] = [0.45, 0.35, 0.65];
    assert.ok(near(spline.map(point, [0, 0, 0]), point, 1e-12));
    assert.ok(near(spline.linear, [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12));
  });

  test("an affine map of the landmarks is reproduced everywhere", (): void => {
    const affine = (p: readonly number[]): number[] => [
      2 * p[0]! + 0.3 * p[1]! + 1,
      -0.5 * p[0]! + 1.5 * p[1]! + 0.2 * p[2]! - 2,
      0.1 * p[0]! + 0.7 * p[2]! + 0.5,
    ];
    const spline = prepareHumanThinPlateSpline(SOURCE, SOURCE.map(affine));
    const point: number[] = [-0.4, 1.7, 0.25];
    assert.ok(near(spline.map(point, [0, 0, 0]), affine(point), 1e-9));
    assert.ok(
      near(spline.linear, [2, 0.3, 0, -0.5, 1.5, 0.2, 0.1, 0, 0.7], 1e-9),
    );
  });

  test("each landmark lands on its target", (): void => {
    const target: number[][] = SOURCE.map(
      (p: number[], i: number): number[] => [
        p[0]! + 0.05 * Math.sin(i),
        p[1]! + 0.04 * Math.cos(2 * i),
        p[2]! - 0.03 * i * i * 0.1,
      ],
    );
    const spline = prepareHumanThinPlateSpline(SOURCE, target);
    SOURCE.forEach((p: number[], i: number): void => {
      assert.ok(near(spline.map(p, [0, 0, 0]), target[i]!, 1e-9));
    });
  });

  test("refuses fewer than four landmark pairs", (): void => {
    assert.throws(() =>
      prepareHumanThinPlateSpline(SOURCE.slice(0, 3), SOURCE.slice(0, 3)),
    );
  });
});
