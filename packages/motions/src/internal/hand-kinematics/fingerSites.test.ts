import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanHand, IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { fingerSites } from "./fingerSites";

type Digit = IAutoMovieMotionHumanHand.DigitSurface;

test("picks the digit sequence of least total wrist travel", (): void => {
  // Three presses along x; each digit's wrist stands off by its own lateral
  // offset, so the cheapest path is found by brute force over all sequences.
  const free: Digit[] = ["indexTip", "middleTip", "ringTip"] as Digit[];
  const lateral: Record<string, number> = { indexTip: 0.02, middleTip: 0, ringTip: -0.02 };
  const sites: number[] = [0, 0.03, 0.01];
  const presses: IAutoMovieMotionHumanHand.IPressSite[] = sites.map((x: number): IAutoMovieMotionHumanHand.IPressSite => ({
    point: { x, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    travel: 0,
  }));
  function wrist(press: IAutoMovieMotionHumanHand.ISitePress): IAutoMovieResult.ISuccess<IAutoMovieVector3, IAutoMovieMotionError> {
    return { success: true, value: { x: press.point.x - lateral[press.digit]!, y: 0, z: 0 } };
  }
  const chosen: readonly Digit[] = requireMotionValue(fingerSites(presses, free, wrist));
  function cost(seq: readonly Digit[]): number {
    return seq.reduce((sum: number, digit: Digit, i: number): number => {
      if (i === 0) return 0;
      const a: number = sites[i - 1]! - lateral[seq[i - 1]!]!;
      const b: number = sites[i]! - lateral[digit]!;
      return sum + Math.abs(a - b);
    }, 0);
  }
  let best: number = Infinity;
  for (const a of free) for (const b of free) for (const c of free) best = Math.min(best, cost([a, b, c]));
  assert.equal(chosen.length, 3);
  assert.ok(Math.abs(cost(chosen) - best) < 1e-15);
});

test("keeps a press's authored digit and breaks ties in finger order", (): void => {
  const free: Digit[] = ["indexTip", "middleTip"] as Digit[];
  const first: IAutoMovieMotionHumanHand.IPressSite = {
    point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, travel: 0,
  };
  const second: IAutoMovieMotionHumanHand.ISitePress = { ...first, digit: "middleTip" };
  function wrist(): IAutoMovieResult.ISuccess<IAutoMovieVector3, IAutoMovieMotionError> {
    return { success: true, value: first.point };
  }
  const chosen: readonly Digit[] = requireMotionValue(fingerSites([first, second], free, wrist));
  assert.deepEqual(chosen, ["indexTip", "middleTip"]);
  assert.deepEqual(requireMotionValue(fingerSites([], free, wrist)), []);
});
