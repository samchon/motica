import { describe, expect, test } from "vitest";

import { HUMAN_MOUTH_ROUNDED_END } from "./HUMAN_MOUTH_ROUNDED_END";
import { humanMouthTaperedEnd } from "./humanMouthTaperedEnd";

describe("humanMouthTaperedEnd", (): void => {
  const h: number = 1e-7;

  test("continues the held sections' value and taper, and closes square to the axis", (): void => {
    const end = humanMouthTaperedEnd([0.9, 10], [0.96, 7], 1);
    expect(end(0.96)).toBeCloseTo(7, 9);
    expect((end(0.96 + h) - end(0.96)) / h).toBeCloseTo((7 - 10) / 0.06, 3);
    expect(end(1)).toBe(0);
    // Square to the axis: the slope grows without bound into the end.
    expect((end(1) - end(1 - h)) / h).toBeLessThan(-1e3);
  });

  test("narrows ever faster to the end, with no rim", (): void => {
    const end = humanMouthTaperedEnd([0.9, 10], [0.96, 7], 1);
    let previous: number = (end(0.96 + 1e-4) - end(0.96)) / 1e-4;
    for (let s: number = 0.961; s < 0.999; s += 0.001) {
      const slope: number = (end(s + 1e-4) - end(s)) / 1e-4;
      expect(slope).toBeLessThan(previous);
      previous = slope;
    }
  });

  test("is the rounded end where the held sections stand level", (): void => {
    const end = humanMouthTaperedEnd([0.9, 4], [0.96, 4], 1);
    for (const [share, reach] of HUMAN_MOUTH_ROUNDED_END)
      expect(end(1 - share * 0.04)).toBeCloseTo(4 * reach, 9);
  });

  test("takes the level end for a rising taper, and stops short of a square root for a steeper one", (): void => {
    const rising = humanMouthTaperedEnd([0.9, 3], [0.96, 4], 1);
    expect((rising(0.96 + h) - rising(0.96)) / h).toBeCloseTo(0, 3);
    const steep = humanMouthTaperedEnd([0.9, 100], [0.96, 4], 1);
    const slope: number = (steep(0.96 + h) - steep(0.96)) / h;
    expect(slope).toBeLessThan(0);
    expect(slope).toBeGreaterThan(-4 / (2 * 0.04));
  });

  test("rejects held sections out of order and a negative value", (): void => {
    expect((): unknown => humanMouthTaperedEnd([0.96, 4], [0.9, 3], 1)).toThrow();
    expect((): unknown => humanMouthTaperedEnd([0.9, 4], [1, 3], 1)).toThrow();
    expect((): unknown => humanMouthTaperedEnd([0.9, 4], [0.96, -1], 1)).toThrow();
  });
});
