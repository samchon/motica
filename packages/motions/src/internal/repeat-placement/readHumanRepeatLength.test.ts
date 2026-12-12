import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanRepeat,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readHumanRepeatLength } from "./readHumanRepeatLength";

describe("readHumanRepeatLength", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});
  const stroke: IAutoMovieMotionHumanRepeat.IStroke = {
    type: "twist",
    effector: { type: "hand", side: "right" },
    angle: 30,
  };
  const length = (
    fields: Omit<IAutoMovieMotionHumanRepeat.ILength, "stroke">,
  ): IAutoMovieMotionHumanRepeat.ILength => ({ stroke, ...fields });

  test("lasts the count of given cycles", () => {
    assert.equal(requireMotionValue(readHumanRepeatLength(context, length({ count: 3, cycleSeconds: 0.5 }))), 1.5);
  });

  test("refuses a count that is not a positive whole number before anything else", () => {
    assert.equal(readMotionFinding(readHumanRepeatLength(context, length({ count: 0, cycleSeconds: 0.5 }))).axis, "count");
  });

  test("refuses a pace of no speed or a backward one", () => {
    for (const speed of [0, -0.2]) {
      const finding: IAutoMovieMotionError = readMotionFinding(readHumanRepeatLength(context, length({ count: 2, speed })));
      assert.ok(finding.kind === "parameter" &&
          finding.axis === "speed" &&
          finding.value === speed &&
          finding.reason === "a stroke paced at no speed never ends");
    }
  });
});
