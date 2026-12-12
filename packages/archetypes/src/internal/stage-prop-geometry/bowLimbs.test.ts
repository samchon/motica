import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { BOW_STRING } from "./BOW_STRING";
import { bowLimbs } from "./bowLimbs";

/** A 70-inch recurve braced at 9 inches, drawn 20 inches past the brace, metres. */
const HALF: number = 0.889;
const BRACE: number = 0.2286;
const TRAVEL: number = 0.508;
const REACH: number = Math.hypot(HALF, BRACE);
const ALPHA: number = Math.atan2(BRACE, HALF);

/** The turned limb tip's distance from the nock drawn `x` past the brace. */
function stringHalf(x: number, degrees: number): number {
  const phi: number = (degrees * Math.PI) / 180;
  return Math.hypot(REACH * Math.cos(ALPHA + phi), REACH * Math.sin(ALPHA + phi) - (BRACE + x));
}

describe("bowLimbs", (): void => {
  test("turns each limb so its tip stays the string's half length from the drawn nock at every row", (): void => {
    for (const [x, degrees] of bowLimbs(HALF, BRACE, TRAVEL))
      assert(Math.abs(stringHalf(x, degrees) - HALF) <= 1e-12, `row ${x}: ${stringHalf(x, degrees)}`);
  });

  test("runs from the neutral brace to the full travel, the turn rising with it", (): void => {
    const rows = bowLimbs(HALF, BRACE, TRAVEL);
    assert.deepEqual(rows[0], [0, 0]);
    assert.equal(rows[rows.length - 1]?.[0], TRAVEL);
    for (let k: number = 1; k < rows.length; ++k) {
      const [before, row] = [rows[k - 1], rows[k]];
      assert(before !== undefined && row !== undefined, `row ${k}`);
      assert(row[0] > before[0] && row[1] > before[1], `row ${k} rises`);
    }
  });

  test("spaces the rows so a turn read linearly between two keeps the string within its tolerance at their middle", (): void => {
    const rows = bowLimbs(HALF, BRACE, TRAVEL);
    for (let k: number = 1; k < rows.length; ++k) {
      const [before, row] = [rows[k - 1], rows[k]];
      assert(before !== undefined && row !== undefined, `row ${k}`);
      const middle: number = before[0] + (row[0] - before[0]) / 2;
      assert(Math.abs(stringHalf(middle, (before[1] + row[1]) / 2) - HALF) <= BOW_STRING, `between rows ${k - 1} and ${k}`);
    }
  });

  test("gives a zero stroke the neutral row alone", (): void => {
    assert.deepEqual(bowLimbs(HALF, BRACE, 0), [[0, 0]]);
  });

  test("refuses nonpositive dimensions, a negative travel and a draw past the limb and string triangle", (): void => {
    const most: number = REACH - BRACE + HALF;
    for (const [half, brace, travel, axis] of [
      [0, BRACE, TRAVEL, "half"],
      [HALF, -0.1, TRAVEL, "brace"],
      [HALF, BRACE, -0.01, "travel"],
      [HALF, BRACE, most * 1.001, "travel"],
    ] satisfies [number, number, number, "half" | "brace" | "travel"][])
      assert.throws(
        (): unknown => bowLimbs(half, brace, travel),
        (error: unknown): boolean => isArchetypeError(error) && error.axis === axis,
        `${axis}: ${half}, ${brace}, ${travel}`,
      );
  });
});

describe("bowLimbs numerics", (): void => {
  const degrees = (radians: number): number => (radians * 180) / Math.PI;
  const last = (rows: [number, number][]): [number, number] => rows[rows.length - 1]!;

  test("refuses unrepresentable reach and nock geometry", (): void => {
    for (const [half, brace, travel] of [
      [Number.MAX_VALUE, Number.MAX_VALUE, 0],
      [1, Number.MAX_VALUE, Number.MAX_VALUE],
      [1, Number.MAX_VALUE, 3],
    ] as const)
      assert.throws(
        () => bowLimbs(half, brace, travel),
        (error: unknown): boolean => isArchetypeError(error) && error.axis === "geometry",
        `${half} ${brace} ${travel}`,
      );
  });

  test("ends a 3-4-5 triangle drawn to its tangent with the limb on the draw axis, in strictly rising rows", (): void => {
    for (const scale of [1, 2 ** -700]) {
      const rows = bowLimbs(3 * scale, 4 * scale, 4 * scale);
      assert.equal(last(rows)[0], 4 * scale);
      assert.ok(Math.abs(last(rows)[1] - degrees(Math.atan2(3, 4))) <= 1e-12, `scale ${scale}`);
      for (let k: number = 1; k < rows.length; ++k) assert.ok(rows[k]![0] > rows[k - 1]![0], `row ${k}`);
    }
  });

  test("keeps the turn of a 1e-200 triangle whose squared sides underflow", (): void => {
    const end = last(bowLimbs(3e-200, 4e-200, 1e-200));
    assert.equal(end[0], 1e-200);
    assert.ok(Math.abs(end[1] - degrees(Math.asin(41 / 50) - Math.atan2(4, 3))) <= 1e-12);
  });

  test("keeps a small positive turn, a quarter of brace over half, from underflow and cancellation", (): void => {
    for (const [half, brace] of [
      [1, 2 ** -600],
      [2 ** 50, 1],
    ] as const) {
      const turn: number = last(bowLimbs(half, brace, brace))[1];
      assert.ok(turn > 0 && Math.abs(turn / degrees(brace / half / 4) - 1) <= 1e-12, `${half} ${brace}`);
    }
  });
});

