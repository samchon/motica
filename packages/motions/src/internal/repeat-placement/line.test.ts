import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { line } from "./line";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("line", () => {
  test("refuses a slide along the line for anything but a held tool, before reading any frame", () => {
    const context: IAutoMovieMotionHumanActionContext = { subject: "performer", offset: 0 } as IAutoMovieMotionHumanActionContext;
    const goal = { type: "site", site: "tabletop" } as const;
    for (const effector of [{ type: "hand", side: "left" }, { type: "foot", side: "right" }] as const) {
      const error: ReturnType<typeof readMotionFinding> = readMotionFinding(line(context, effector, goal, 0));
      assert.deepEqual([error.kind, error.axis, error.value], ["parameter", "stroke.along", "line"]);
      assert.equal(error.reason, "only a held tool has a grip-to-face line to slide along");
    }
  });
});
