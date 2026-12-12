import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { heldToolContext } from "../test/motions/heldToolContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanHoeStroke } from "./prepareHumanHoeStroke";

describe("prepareHumanHoeStroke", () => {
  test("keeps the hoe in the hand that holds it through the draw", async () => {
    const fixture: heldToolContext.IFixture = await heldToolContext();
    const plan: Parameters<typeof fixture.grips>[0] = requireMotionValue(prepareHumanHoeStroke(
      fixture.context<AutoMovieMotionHumanTasks.IHoeBed>({
        hoe: "tool",
        blade: "tip",
        bed: fixture.surface,
        raised: { x: 0, y: 0, z: 0 },
        bite: { x: 0, y: -0.01, z: 0.01 },
        pullEnd: { x: 0, y: -0.01, z: -0.01 },
        lifted: { x: 0, y: 0.01, z: -0.01 },
        lowerSeconds: 0.25,
        pullSeconds: 0.5,
        liftSeconds: 0.25,
      }),
    ));
    assert.ok(fixture.grips(plan, "tool", "right"), "the right hand grips the hoe over the act");
  });
});
