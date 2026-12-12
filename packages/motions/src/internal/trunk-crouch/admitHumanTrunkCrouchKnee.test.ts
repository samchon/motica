import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanTrunk } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { admitHumanTrunkCrouchKnee } from "./admitHumanTrunkCrouchKnee";

describe("admitHumanTrunkCrouchKnee", () => {
  const props = (extra: Partial<IAutoMovieMotionHumanTrunk.ICrouch<string>>): IAutoMovieMotionHumanTrunk.ICrouch<string> =>
    ({ depth: { type: "knee", degrees: 90 }, pitch: 0, ...extra }) as IAutoMovieMotionHumanTrunk.ICrouch<string>;
  function refusal(task: () => ReturnType<typeof admitHumanTrunkCrouchKnee>): ReturnType<typeof readMotionFinding> | null {
    const result: ReturnType<typeof admitHumanTrunkCrouchKnee> = task();
    if (result.success) return null;
    assert.equal(result.value, null);
    return readMotionFinding(result);
  }

  test("refuses a knee flexion that is not positive and admits the smallest positive one", () => {
    for (const degrees of [0, -10]) {
      const refused = refusal(() => admitHumanTrunkCrouchKnee(props({}), { type: "knee", degrees }));
      assert.equal(refused?.kind, "parameter");
      assert.equal(refused?.axis, "depth.degrees");
      assert.equal(refused?.value, degrees);
    }
    assert.equal(refusal(() => admitHumanTrunkCrouchKnee(props({}), { type: "knee", degrees: Number.MIN_VALUE })), null);
  });

  test("refuses a travel back, which only a metric depth reads", () => {
    const refused = refusal(() => admitHumanTrunkCrouchKnee(props({ back: 0.05 }), { type: "knee", degrees: 90 }));
    assert.equal(refused?.axis, "back");
    assert.equal(refused?.value, 0.05);
  });

  test("refuses one planted leg and admits both or the default", () => {
    const refused = refusal(() => admitHumanTrunkCrouchKnee(props({ legs: ["left"] }), { type: "knee", degrees: 90 }));
    assert.equal(refused?.axis, "legs");
    assert.equal(refusal(() => admitHumanTrunkCrouchKnee(props({ legs: ["left", "right"] }), { type: "knee", degrees: 90 })), null);
    assert.equal(refusal(() => admitHumanTrunkCrouchKnee(props({}), { type: "knee", degrees: 90 })), null);
  });
});
