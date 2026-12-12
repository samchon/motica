import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { heldToolContext } from "../test/motions/heldToolContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanPaintStroke } from "./prepareHumanPaintStroke";

describe("prepareHumanPaintStroke", () => {
  test("keeps the brush in the hand that holds it through the stroke", async () => {
    const fixture: heldToolContext.IFixture = await heldToolContext();
    const plan: Parameters<typeof fixture.grips>[0] = requireMotionValue(prepareHumanPaintStroke(
      fixture.context<AutoMovieMotionHumanTasks.IPaintStroke>({
        brush: "tool",
        tip: "tip",
        surface: fixture.surface,
        path: { type: "polyline", points: [{ x: 0, y: 0, z: 0 }, { x: 0.02, y: 0, z: 0 }] },
        seconds: 0.5,
      }),
    ));
    assert.ok(fixture.grips(plan, "tool", "right"), "the right hand grips the brush over the act");
  });
});
