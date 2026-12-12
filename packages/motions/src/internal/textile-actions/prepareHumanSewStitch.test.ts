import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { heldToolContext } from "../test/motions/heldToolContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanSewStitch } from "./prepareHumanSewStitch";

describe("prepareHumanSewStitch", () => {
  test("keeps the needle in the needle hand through the stitch", async () => {
    const fixture: heldToolContext.IFixture = await heldToolContext();
    const plan: Parameters<typeof fixture.grips>[0] = requireMotionValue(prepareHumanSewStitch(
      fixture.context<AutoMovieMotionHumanTasks.ISewStitch>({
        needle: "tool",
        tip: "tip",
        fabric: fixture.surface,
        ready: { x: 0, y: 0, z: 0 },
        pierced: { x: 0.015, y: -0.004, z: 0 },
        underFabric: { x: 0.015, y: -0.008, z: 0.008 },
        emerged: { x: 0.015, y: -0.004, z: 0.015 },
        drawn: { x: 0.015, y: 0.008, z: 0.025 },
        insertSeconds: 0.25,
        passSeconds: 0.25,
        emergeSeconds: 0.25,
        drawSeconds: 0.25,
        side: "right",
        digits: [],
      }),
    ));
    assert.ok(fixture.grips(plan, "tool", "right"), "the right hand grips the needle over the act");
  });
});
