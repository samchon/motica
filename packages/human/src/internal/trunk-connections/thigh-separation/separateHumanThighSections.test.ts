import { nclose, throwsError } from "@automovie/config";
import { AutoMovieEngineLoftViewFullSource } from "@automovie/engine";
import type {
  IAutoMovieHumanConicLoft,
  IAutoMovieLoftViewFullSource,
  IAutoMovieViewPart,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieHumanConicLoft } from "../../../generation/AutoMovieHumanConicLoft";
import { AutoMovieHumanConicSection } from "../../../generation/AutoMovieHumanConicSection";
import type { IHumanThighSeparationParams } from "./IHumanThighSeparationParams";
import { humanSmoothPositiveJet } from "./humanSmoothPositiveJet";
import { separateHumanThighSections } from "./separateHumanThighSections";

const PARAMS: IHumanThighSeparationParams = {
  clearanceMm: 2,
  smoothingRadiusMm: 2,
  angularSamples: 64,
  refinementTolerance: 1e-7,
};

/** Build a synthetic bilateral circular-section leg tube descending from `zCentre` mm. */
function makeSyntheticLegPair(
  zCentre: number,
  proximalRadiusMm: number,
  distalRadiusMm: number,
): [IAutoMovieViewPart, IAutoMovieViewPart] {
  const knots: number[] = [0, 25, 50, 75, 100, 150, 200, 300, 400];
  const radii: number[] = knots.map(
    (s: number): number =>
      proximalRadiusMm + ((distalRadiusMm - proximalRadiusMm) * s) / 400,
  );
  const rho: number = Math.SQRT2 - 1;
  const values: number[][] = [
    radii.map((r: number): number => r),
    radii.map((): number => 0),
    radii.map((): number => 0),
    radii.map((r: number): number => r),
    radii.map((r: number): number => -r),
    radii.map((): number => 0),
    radii.map((): number => 0),
    radii.map((r: number): number => -r),
    radii.map((): number => rho),
    radii.map((): number => rho),
    radii.map((): number => rho),
    radii.map((): number => rho),
  ];
  const leftFamily: IAutoMovieHumanConicLoft.IFamily = {
    name: "synthetic.leg",
    centres: [
      [0, 500, zCentre],
      [0, 100, zCentre],
    ],
    halves: [],
    up: [1, 0, 0],
    layout: AutoMovieHumanConicSection.limb(0),
    knots,
    values,
  };
  const rightFamily: IAutoMovieHumanConicLoft.IFamily =
    AutoMovieHumanConicLoft.mirror(leftFamily, "synthetic.leg.mirror");
  return [
    AutoMovieHumanConicLoft.part(leftFamily, knots),
    AutoMovieHumanConicLoft.part(rightFamily, knots),
  ];
}

describe("humanSmoothPositiveJet", () => {
  test("matches 0 below -r, identity above +r, and C2 boundary jets at ±r", () => {
    const r: number = 4;
    assert.deepStrictEqual(humanSmoothPositiveJet(-r - 1, r), [0, 0, 0]);
    assert.deepStrictEqual(humanSmoothPositiveJet(-r, r), [0, 0, 0]);
    assert.deepStrictEqual(humanSmoothPositiveJet(r, r), [r, 1, 0]);
    assert.deepStrictEqual(humanSmoothPositiveJet(r + 3, r), [r + 3, 1, 0]);
    // At x = 0: value = 3r / 16, first = 1/2, second = 3 / (4r).
    const atZero: [number, number, number] = humanSmoothPositiveJet(0, r);
    assert.ok(nclose(atZero[0], (3 * r) / 16, 1e-12));
    assert.ok(nclose(atZero[1], 0.5, 1e-12));
    assert.ok(nclose(atZero[2], 3 / (4 * r), 1e-12));
  });

  test("upper-bounds max(x, 0), is strictly convex on (-r, r), and matches finite-difference derivatives", () => {
    const r: number = 3;
    const h: number = 1e-5;
    let prevValue: number = -Infinity;
    let prevSlope: number = -Infinity;
    for (let x: number = -r - 0.5; x <= r + 0.5; x += 0.25) {
      const [val, d1, d2]: [number, number, number] = humanSmoothPositiveJet(
        x,
        r,
      );
      assert.ok(val >= Math.max(x, 0) - 1e-12);
      assert.ok(val >= prevValue - 1e-12);
      assert.ok(d1 >= prevSlope - 1e-12);
      assert.ok(d2 >= -1e-12);
      prevValue = val;
      prevSlope = d1;

      const [plus, d1Plus]: [number, number, number] = humanSmoothPositiveJet(
        x + h,
        r,
      );
      const [minus, d1Minus]: [number, number, number] = humanSmoothPositiveJet(
        x - h,
        r,
      );
      assert.ok(nclose((plus - minus) / (2 * h), d1, 1e-7));
      assert.ok(nclose((d1Plus - d1Minus) / (2 * h), d2, 1e-6));
    }
  });

  test("refuses non-positive smoothing radius", () => {
    assert.ok(throwsError(() => humanSmoothPositiveJet(0, 0), "positive"));
    assert.ok(throwsError(() => humanSmoothPositiveJet(0, -1), "positive"));
  });
});

describe("separateHumanThighSections", () => {
  test("leaves already-clear opposing tubes untouched", () => {
    const [left, right]: [IAutoMovieViewPart, IAutoMovieViewPart] =
      makeSyntheticLegPair(100, 50, 30);
    const [outLeft, outRight]: [IAutoMovieViewPart, IAutoMovieViewPart] =
      separateHumanThighSections(left, right, 400, PARAMS);
    assert.strictEqual(outLeft, left);
    assert.strictEqual(outRight, right);
  });

  test("separates overlapping proximal tubes bilaterally to satisfy clearance while preserving section diameter", () => {
    // Proximal radius 70 at z=65 penetrates z=0 by 5 mm; distal radius 30 at z=65 clears by 35 mm.
    const [left, right]: [IAutoMovieViewPart, IAutoMovieViewPart] =
      makeSyntheticLegPair(65, 70, 30);
    const [outLeft, outRight]: [IAutoMovieViewPart, IAutoMovieViewPart] =
      separateHumanThighSections(left, right, 400, PARAMS);
    const readL: ReturnType<typeof AutoMovieEngineLoftViewFullSource.create> =
      AutoMovieEngineLoftViewFullSource.create(outLeft);
    const readR: ReturnType<typeof AutoMovieEngineLoftViewFullSource.create> =
      AutoMovieEngineLoftViewFullSource.create(outRight);
    assert.ok(readL.success && readR.success);

    for (const s of [0, 50, 100, 200, 300, 400]) {
      let minLeftZ: number = Infinity;
      let maxLeftZ: number = -Infinity;
      let maxRightZ: number = -Infinity;
      for (let k: number = 0; k < 64; ++k) {
        const phase: number = (2 * Math.PI * k) / 64;
        const leftPoint: ReturnType<IAutoMovieLoftViewFullSource.IReader["point"]> = readL.value.point(s, phase);
        const rightPoint: ReturnType<IAutoMovieLoftViewFullSource.IReader["point"]> = readR.value.point(s, phase);
        assert.ok(leftPoint.success && rightPoint.success);
        const zl: number = leftPoint.value[2];
        const zr: number = rightPoint.value[2];
        minLeftZ = Math.min(minLeftZ, zl);
        maxLeftZ = Math.max(maxLeftZ, zl);
        maxRightZ = Math.max(maxRightZ, zr);
      }
      // Clearance achieved on both sides with bilateral mirror symmetry.
      assert.ok(minLeftZ >= PARAMS.clearanceMm - 0.05);
      assert.ok(nclose(minLeftZ, -maxRightZ, 1e-6));
      // Pure translation preserves full mediolateral diameter 2 * r(s).
      const expectedDiameter: number = 2 * (70 + ((30 - 70) * s) / 400);
      assert.ok(nclose(maxLeftZ - minLeftZ, expectedDiameter, 1e-4));
    }
  });

  test("refuses invalid clearance, smoothing, or sampling parameters", () => {
    const [left, right]: [IAutoMovieViewPart, IAutoMovieViewPart] =
      makeSyntheticLegPair(100, 50, 30);
    assert.ok(
      throwsError(
        () =>
          separateHumanThighSections(left, right, 400, {
            ...PARAMS,
            clearanceMm: 0,
          }),
        "positive",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          separateHumanThighSections(left, right, 400, {
            ...PARAMS,
            smoothingRadiusMm: -1,
          }),
        "positive",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          separateHumanThighSections(left, right, 400, {
            ...PARAMS,
            angularSamples: 4,
          }),
        "integer >= 8",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          separateHumanThighSections(left, right, 400, {
            ...PARAMS,
            refinementTolerance: 0,
          }),
        "positive",
      ),
    );
  });
});
