import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieLoftRelief, IAutoMovieLoftSurfaceJet } from "@automovie/interface";

import { jet } from "./jet";

const bump: IAutoMovieLoftRelief = {
  name: "bump",
  stations: { start: 10, end: 30 },
  phases: { start: 0, end: 1 },
  axis: [1, 0, 0],
  rows: 7,
  columns: 7,
  heights: Array.from({ length: 49 }, (_: unknown, index: number): number =>
    index === 24 ? 9 : 0,
  ),
};

/** f_ss and f_tt at the centre knot: knot weight 2/3, second weight -2, su = 1/5, sv = 4. */
const FSS: number = (9 * (-2) * (2 / 3)) / 25;
const FTT: number = 9 * (2 / 3) * (-2) * 16;

function zero(): IAutoMovieLoftSurfaceJet {
  const v = (): AutoMovieVector3Tuple => [0, 0, 0];
  return { p: v(), s: v(), t: v(), ss: v(), st: v(), tt: v() } as IAutoMovieLoftSurfaceJet;
}

function close(actual: readonly number[], expected: readonly number[]): void {
  actual.forEach((value: number, index: number): void =>
    assert.ok(Math.abs(value - expected[index]!) <= 1e-9, `${index}: ${value}`),
  );
}

describe("jet", () => {
  test("adds a fixed-axis relief's height jet along the axis", () => {
    const value: IAutoMovieLoftSurfaceJet = zero();
    assert.ok(jet(value, [bump], 20, 0.5).success);
    close(value.p, [4, 0, 0]);
    close(value.s, [0, 0, 0]);
    close(value.t, [0, 0, 0]);
    close(value.ss, [FSS, 0, 0]);
    close(value.st, [0, 0, 0]);
    close(value.tt, [FTT, 0, 0]);
  });

  test("adds the turning direction's phase partials by the product rule", () => {
    // At the centre e = a, e' = b and e'' = -a.
    const value: IAutoMovieLoftSurfaceJet = zero();
    assert.ok(jet(value, [{ ...bump, turn: [0, 0, 1] }], 20, 0.5).success);
    close(value.p, [4, 0, 0]);
    close(value.t, [0, 0, 4]);
    close(value.tt, [FTT - 4, 0, 0]);
  });

  test("adds a constant direction field's heights along its turned axis", () => {
    const angle: number = 0.3;
    const value: IAutoMovieLoftSurfaceJet = zero();
    assert.ok(jet(value, [{ ...bump, turn: [0, 0, 1], bearing: { turn: new Array<number>(49).fill(angle) } }], 20, 0.5).success);
    close(value.p, [4 * Math.cos(angle), 0, 4 * Math.sin(angle)]);
    close(value.ss, [FSS * Math.cos(angle), 0, FSS * Math.sin(angle)]);
  });

  test("skips a relief whose jet vanishes", () => {
    const value: IAutoMovieLoftSurfaceJet = zero();
    assert.ok(jet(value, [bump], 40, 0.5).success);
    assert.deepEqual(value, zero());
  });
});
