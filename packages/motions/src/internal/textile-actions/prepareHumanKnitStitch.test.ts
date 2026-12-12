import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { heldToolContext } from "../test/motions/heldToolContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanKnitStitch } from "./prepareHumanKnitStitch";

describe("prepareHumanKnitStitch", () => {
  test("keeps the working needle and the resting needle in their hands through the stitch", async () => {
    const fixture: heldToolContext.IFixture = await heldToolContext();
    const params: AutoMovieMotionHumanTasks.IKnitStitch = {
      needle: "tool",
      tip: "tip",
      restingNeedle: { type: "held", prop: "resting" },
      ready: { x: 0, y: 0, z: 0 },
      inserted: { x: 0.005, y: 0, z: 0.005 },
      wrapped: { x: 0.01, y: 0.004, z: 0.01 },
      drawn: { x: 0.005, y: 0.008, z: 0.012 },
      slipped: { x: 0, y: 0.01, z: 0.015 },
      insertSeconds: 0.25,
      wrapSeconds: 0.25,
      drawSeconds: 0.25,
      slipSeconds: 0.25,
      side: "right",
      digits: [],
    };
    const plan: Parameters<typeof fixture.grips>[0] = requireMotionValue(prepareHumanKnitStitch(fixture.context(params)));
    assert.ok(fixture.grips(plan, "tool", "right"), "the right hand grips the working needle over the act");
    assert.ok(fixture.grips(plan, "resting", "left"), "the left hand grips the resting needle over the act");
  });
});
