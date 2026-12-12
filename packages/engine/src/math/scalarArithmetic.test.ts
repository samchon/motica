import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMath as MathEngine } from "../index";
import type { IAutoMovieRootSearch } from "@automovie/interface";


describe("scalar arithmetic", () => {
  test("keeps periodic arithmetic inside the declared interval", () => {
    for (const [value, expected] of [
      [370.5, 10.5],
      [-1, 359],
      [-360, 0],
      [-1e-20, 0],
    ] as const)
      assert.ok(MathEngine.positiveModulo(value, 360) === expected);
    assert.equal(MathEngine.addPositiveModulo(350, 20, 360), 10);
    assert.equal(MathEngine.addPositiveModulo(-10, 360, 360), 350);
    assert.deepEqual([190, -190, 540, 180, -180].map(MathEngine.shortestDegrees), [
      -170, 170, 180, 180, 180,
    ]);
    assert.deepEqual(
      [0, 1, 2].map((index) => MathEngine.periodicWidth([0, 1, 3], 3, 4, index)),
      [1, 2, 1],
    );
  });

  test("selects a bounded angle alias and preserves an admitted endpoint", () => {
    const bounded = MathEngine.prepareNearestAngleAlias({ min: -90, max: 90 });
    assert.equal(bounded(45), 45);
    assert.equal(bounded(300), -60);
    const broad = MathEngine.prepareNearestAngleAlias({ min: -400, max: 400 });
    // Several aliases are admitted; the one nearest the angle wins.
    assert.equal(broad(10), 10);
    assert.equal(broad(500), 140);
    const positive = MathEngine.prepareNearestAngleAlias({ min: 10, max: 20 });
    assert.equal(positive(200), -160);
    // -165 and 195 lie 175 below and above [10, 20]; the tie goes below.
    assert.equal(positive(195), -165);
    assert.equal(positive(-190), 170);
    const unbounded = MathEngine.prepareNearestAngleAlias(null);
    assert.equal(unbounded(359), -1);
    assert.equal(unbounded(-0), -0);
  });

  test("clamps finite inputs and reports the signed double area", () => {
    assert.deepEqual([5, -5, 0.5].map((value) => MathEngine.clamp(value, -1, 2)), [
      2, -1, 0.5,
    ]);
    assert.ok(Number.isNaN(MathEngine.clamp(NaN, 0, 1)));
    assert.equal(MathEngine.orient2d([0, 0], [2, 0], [0, 3]), 6);
    assert.equal(MathEngine.orient2d([0, 0], [0, 3], [2, 0]), -6);
    assert.equal(MathEngine.orient2d([0, 0], [1, 1], [3, 3]), 0);
  });

  test("protects midpoint and decimal rounding from intermediate overflow", () => {
    assert.equal(MathEngine.midpoint(-6, 2), -2);
    for (const extreme of [Number.MAX_VALUE, -Number.MAX_VALUE])
      assert.equal(MathEngine.midpoint(extreme, extreme), extreme);
    assert.equal(MathEngine.roundToThousandths(1.2344), 1.234);
    assert.equal(MathEngine.roundToThousandths(1.2346), 1.235);
    assert.equal(MathEngine.roundToThousandths(Number.MAX_VALUE), Number.MAX_VALUE);
    assert.equal(MathEngine.fitsBinary64Product(1e154, 1e154), true);
    assert.equal(MathEngine.fitsBinary64Product(1e155, 1e155), false);
    assert.equal(MathEngine.fitsBinary64Product(Infinity, 0), true);
  });

  test("steps across a binary64 exponent and signed-zero boundary", () => {
    // The binary64 significand has 52 fraction bits, so spacing halves below 1.
    for (const [value, upper, expected] of [
      [1, true, 1 + 2 ** -52],
      [1, false, 1 - 2 ** -53],
      [-1, false, -(1 + 2 ** -52)],
      [0, false, -Number.MIN_VALUE],
      [Number.MIN_VALUE, false, 0],
      [-Number.MIN_VALUE, true, -0],
    ] as const)
      assert.equal(MathEngine.adjacentFloat64(value, upper), expected);
    for (const [value, upper] of [
      [Number.MAX_VALUE, true],
      [-Number.MAX_VALUE, false],
    ] as const)
      assert.throws(() => MathEngine.adjacentFloat64(value, upper), /overflowing/);
  });

  test("preserves Hermite endpoints and scales a derivative by the interval", () => {
    const endpoints = MathEngine.prepareCubicHermiteValue(3, 5, 9, 7, 2);
    near(endpoints(0), 3);
    near(endpoints(1), 9);
    near(MathEngine.prepareCubicHermiteValue(2, 0, 6, 0, 1)(0.5), 4);
    // The outgoing Hermite basis at 1/2 is 1/8, with a two-unit interval.
    near(MathEngine.prepareCubicHermiteValue(0, 1, 0, 0, 2)(0.5), 0.25);
  });

  test("evaluates I0 at fixed Kaiser-window reference values", () => {
    for (const [x, expected] of [
      [0, 1],
      [1, 1.2660658777520082],
      [4, 11.30192195213633],
      [8, 427.56411572180485],
    ] as const)
      near(MathEngine.kaiserBesselI0(x), expected);
  });
});

describe("deterministic seeds", () => {
  test("mixes the seed word, high word and salt", () => {
    const reference = 2_856_422_185;
    assert.equal(MathEngine.mixSeed(12_345, 7), reference);
    for (const [seed, salt] of [
      [12_346, 7],
      [12_345 + 2 ** 32, 7],
      [12_345, 8],
    ] as const)
      assert.notEqual(MathEngine.mixSeed(seed, salt), reference);
  });

  test("keeps a fixed seed sweep inside the unit interval and distinguishes ordered tuples", () => {
    const sample = MathEngine.seededValue(1, 2);
    assert.equal(MathEngine.seededValue(1, 2), sample);
    assert.notEqual(MathEngine.seededValue(2, 1), sample);
    assert.notEqual(MathEngine.seededValue(1, 2, 0), sample);
    let sum = 0;
    for (let seed = 0; seed < 1000; seed++) {
      const value = MathEngine.seededValue(seed);
      assert.ok(value >= 0 && value < 1);
      sum += value;
    }
    near(sum / 1000, 0.5, 0.05);
  });
});

describe("bracketed searches", () => {
  const tolerance = 1e-12;
  const square = (x: number): number => x ** 2 - 2;

  test("bisects toward the far side in either direction and skips a narrow bracket", () => {
    const visited: number[] = [];
    const result = MathEngine.bracketedBisection(
      (x) => {
        visited.push(x);
        return square(x) < 0;
      },
      0, 2, tolerance,
    );
    assert.ok(result >= Math.SQRT2 && result - Math.SQRT2 <= tolerance);
    assert.equal(visited.length, Math.ceil(Math.log2(2 / tolerance)));
    assert.ok(visited.every((x) => x > 0 && x < 2));
    const reverse = MathEngine.bracketedBisection((x) => square(x) < 0, 0, -2, tolerance);
    assert.ok(reverse <= -Math.SQRT2 && -Math.SQRT2 - reverse <= tolerance);
    const high = 1 + 1e-10;
    assert.equal(
      MathEngine.bracketedBisection(() => assert.fail("read an endpoint"), 1, high, 1e-9),
      high,
    );
    assert.throws(() => MathEngine.bracketedBisection(() => true, 0, 1, 0));
  });

  test("keeps a crossing bracket and skips evaluation of supplied endpoint values", () => {
    const visited: number[] = [];
    for (const known of [undefined, { low: -0.3, high: 0.7 }]) {
      visited.length = 0;
      const result = MathEngine.bracketedCrossing({
        f: (x) => { visited.push(x); return x - 0.3; },
        past: (value) => value >= 0,
        low: 0,
        high: 1,
        ...(known ? { known } : {}),
        tolerance,
      });
      assert.ok(result.low < 0.3 && result.high >= 0.3);
      assert.ok(result.high - result.low <= tolerance);
      assert.ok(visited.length > 0);
      if (known) assert.ok(visited.every((x) => x > 0 && x < 1));
    }
  });

  test("locates smooth and nonsmooth minima in either input order", () => {
    for (const [low, high] of [[0, 1], [1, 0]] as const) {
      const result = MathEngine.bracketedMinimum((x) => (x - 0.3) ** 2, low, high, 1e-9);
      near(result.at, 0.3, 1e-4);
      near(result.value, 0, 1e-8);
    }
    near(MathEngine.bracketedMinimum((x) => Math.abs(x - 0.7), 0, 1, 1e-9).at, 0.7, 1e-4);
    assert.throws(() => MathEngine.bracketedMinimum((x) => x, 0, 1, 0));
  });

  test("finds an endpoint without interior reads and converges on an interior zero", () => {
    const seen: number[] = [];
    assert.equal(MathEngine.bracketedRoot((x) => {
      seen.push(x);
      return x - 3;
    }, 3, 5, 1e-9), 3);
    assert.equal(MathEngine.bracketedRoot((x) => {
      seen.push(x);
      return x - 3;
    }, 1, 3, 1e-9), 3);
    // Each end-root bracket reads only its two ends.
    assert.deepEqual(seen, [3, 5, 1, 3]);
    near(MathEngine.bracketedRoot((x) => Math.cos(x) - x, 0, 1, tolerance), 0.7390851332151607);
    // A steep and flat function keeps the interpolation step inside the bracket.
    near(MathEngine.bracketedRoot((x) => Math.exp(8 * x) - 2, -1, 1, tolerance), Math.LN2 / 8, 1e-11);
    near(MathEngine.bracketedRoot(square, 2, 0, tolerance), Math.SQRT2, 1e-11);
    let reads = 0;
    const root = MathEngine.bracketedRoot((x) => {
      reads++;
      return x ** 3 - 2 * x - 5;
    }, 2, 3, tolerance);
    near(root ** 3 - 2 * root - 5, 0, 1e-11);
    assert.ok(reads < 20);
    assert.throws(() => MathEngine.bracketedRoot(square, 2, 3, tolerance));
    assert.throws(() => MathEngine.bracketedRoot(square, 0, 2, 0));
  });

  test("distinguishes an unread sample and a surviving bracket after the step limit", () => {
    const found = MathEngine.bracketedRootSearch(square, 0, 2, tolerance);
    assert.ok(found.success && typeof found.value === "number");
    near(found.value, Math.SQRT2, 1e-11);
    const visited: number[] = [];
    const evaluation = MathEngine.bracketedRootSearch((x) => {
      visited.push(x);
      return x !== 0 && x !== 2 ? null : square(x);
    }, 0, 2, tolerance);
    assert.ok(!evaluation.success);
    assert.deepEqual(evaluation.value, { type: "evaluation", at: 1 });
    assert.deepEqual(visited, [0, 2, 1]);
    const exhausted: IAutoMovieRootSearch.ILimit = {
      type: "limit", at: 1, low: 1, high: 2,
    };
    const limited = MathEngine.bracketedRootSearch(square, 2, 0, tolerance, 1);
    assert.ok(!limited.success);
    assert.deepEqual(limited.value, exhausted);
    assert.throws(() => MathEngine.bracketedRoot(square, 0, 2, tolerance, 1));
  });
});

describe("polynomial unit roots", () => {
  test("retains endpoints and excludes real roots outside the unit interval", () => {
    assert.deepEqual(MathEngine.polynomialUnitRoots([5]), []);
    assert.deepEqual(MathEngine.polynomialUnitRoots([0, 0, 0]), []);
    assert.deepEqual(MathEngine.polynomialUnitRoots([0, -1, 1]), [0, 1]);
    for (const coefficients of [[-1, 2], [-0.25, 0, 1]]) {
      const roots = MathEngine.polynomialUnitRoots(coefficients);
      assert.equal(roots.length, 1);
      near(roots[0]!, 0.5);
    }
  });

  test("distinguishes tangency from two nearby roots and no root", () => {
    // (1 - 5x)^2 has a double root at 1/5 even after multiplying by a power of two.
    for (const scale of [2 ** -500, 2 ** 500]) {
      const tangent = MathEngine.polynomialUnitRoots([scale, -10 * scale, 25 * scale]);
      assert.equal(tangent.length, 1);
      near(tangent[0]!, 0.2);
    }
    const shift = 2 ** -23;
    const split = MathEngine.polynomialUnitRoots([1 - shift ** 2, -10, 25]);
    assert.equal(split.length, 2);
    near(split[0]!, (1 - shift) / 5);
    near(split[1]!, (1 + shift) / 5);
    assert.deepEqual(MathEngine.polynomialUnitRoots([1 + shift ** 2, -10, 25]), []);
  });
});

function near(actual: number, expected: number, tolerance: number = 1e-12): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}.`,
  );
}
