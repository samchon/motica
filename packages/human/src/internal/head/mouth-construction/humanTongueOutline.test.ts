import { describe, expect, test } from "vitest";

import type { IHumanMouthTongueOutline } from "../mouth-prior/IHumanMouthTongueOutline";
import { humanTongueOutline } from "./humanTongueOutline";

const OUTLINE: IHumanMouthTongueOutline = {
  body: [0.4, 0, 0.6, 1],
  blade: [0.9, 0.75],
  tip: 0.05,
};

describe("humanTongueOutline", (): void => {
  const top: (along: number) => number = humanTongueOutline(OUTLINE, 0.5, 2);

  test("ends on the tip point and crowns on the body's ellipse", (): void => {
    expect(top(1)).toBeCloseTo(0.5, 12);
    expect(top(0.4)).toBeCloseTo(1, 12);
    expect(top(0.4 - 0.6)).toBeCloseTo(0, 12);
  });

  test("turns smoothly through the blade's joins", (): void => {
    const h: number = 1e-4;
    let previous: number | null = null;
    let worst: number = 0;
    // Away from the ellipse's back and the tip's front, where the outline
    // stands upright.
    for (let x: number = -0.15; x + h <= 0.99; x += h) {
      const slope: number = (top(x + h) - top(x)) / h;
      if (previous !== null) worst = Math.max(worst, Math.abs(slope - previous));
      previous = slope;
    }
    expect(worst).toBeLessThan(0.05);
  });

  test("falls from its crown to the tip", (): void => {
    for (let i: number = 41; i < 100; ++i)
      expect(top((i + 1) / 100)).toBeLessThan(top(i / 100));
  });

  test("rejects a blade inside the body", (): void => {
    expect((): unknown =>
      humanTongueOutline({ ...OUTLINE, blade: [0.5, 0.5] }, 0.5, 2),
    ).toThrow();
  });
});
