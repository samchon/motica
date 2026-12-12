import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { heldToolContext } from "../test/motions/heldToolContext";
import { prepareHumanBandageWrap } from "./prepareHumanBandageWrap";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanBandageWrap", () => {
  test("keeps the roll in the hand that holds it round the limb", async () => {
    const fixture: heldToolContext.IFixture = await heldToolContext();
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareHumanBandageWrap(
      fixture.context<AutoMovieMotionHumanTasks.IWrapBandage>({
        roll: "tool",
        site: "tip",
        limb: fixture.surface,
        path: { type: "polyline", points: [{ x: 0, y: 0, z: 0 }, { x: 0.015, y: -0.004, z: 0 }, { x: 0.015, y: 0.008, z: 0.025 }] },
        seconds: 1,
      }),
    ));
    assert.ok(fixture.grips(plan, "tool", "right"), "the right hand grips the roll over the act");
  });
});
