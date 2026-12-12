import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionFrameTarget, IAutoMovieMotionHumanRepeat } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { humanStrokeSide } from "./humanStrokeSide";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("humanStrokeSide", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {}, { holds: { right: "brush" } });
  const goal: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: { position: { x: 0, y: 1, z: 0.4 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  };
  const slide: IAutoMovieMotionHumanRepeat.IStroke = { type: "slide", goal, along: "line", travel: 0.1 };

  test("strokes a between stroke on the side of the point it starts from", () => {
    const between: IAutoMovieMotionHumanRepeat.IStroke = {
      type: "between",
      from: { effector: { type: "held", prop: "brush" }, target: goal },
      to: { effector: { type: "hand", side: "left" }, target: goal },
    };
    assert.equal(requireMotionValue(humanStrokeSide(context, between, { type: "hand", side: "left" })), "right");
  });

  test("strokes on the side of the stroke's own effector, else the command's", () => {
    const twist: IAutoMovieMotionHumanRepeat.IStroke = { type: "twist", effector: { type: "hand", side: "left" }, angle: 30 };
    assert.equal(requireMotionValue(humanStrokeSide(context, twist, { type: "hand", side: "right" })), "left");
    assert.equal(requireMotionValue(humanStrokeSide(context, slide, { type: "held", prop: "brush" })), "right");
  });

  test("refuses a stroke that names no effector anywhere", () => {
    assert.equal(readMotionFinding(humanStrokeSide(context, slide, undefined)).axis, "effector");
  });
});
