import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanEffector } from "@automovie/interface";

import { handed } from "./handed";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("handed", () => {
  const hand: IAutoMovieMotionHumanEffector = { type: "hand", side: "right" };

  test("keeps a hand effector", () => {
    assert.equal(requireMotionValue(handed(hand, { type: "twist", effector: hand, angle: 30 })), hand);
  });

  test("refuses a foot for a stroke that moves a hand", () => {
    const foot: IAutoMovieMotionHumanEffector = { type: "foot", side: "left" };
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(handed(foot, { type: "twist", effector: foot, angle: 30 }));
    assert.deepEqual([error.kind, error.axis, error.value], ["parameter", "effector", "foot"]);
    assert.equal(error.reason, "a twist stroke moves a hand or what it holds, not a foot");
  });
});
