import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

import { humanStrokeNeeded } from "./humanStrokeNeeded";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const goal: IAutoMovieMotionFrameTarget = {
  type: "world",
  transform: { position: { x: 0, y: 1, z: 0.4 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
};

test("humanStrokeNeeded prefers the stroke stage's effector over the command's", () => {
  assert.deepEqual(
    requireMotionValue(humanStrokeNeeded({ effector: { type: "hand", side: "left" } }, { type: "twist", effector: { type: "hand", side: "right" }, angle: 30 })),
    { type: "hand", side: "right" },
  );
  assert.deepEqual(
    requireMotionValue(humanStrokeNeeded({ effector: { type: "hand", side: "left" } }, { type: "slide", goal, along: "line", travel: 0.1 })),
    { type: "hand", side: "left" },
  );
});

test("humanStrokeNeeded refuses when neither names the point that strokes", () => {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanStrokeNeeded({}, { type: "slide", goal, along: "line", travel: 0.1 }));
  assert.deepEqual([error.axis, error.value], ["effector", "slide"]);
});
