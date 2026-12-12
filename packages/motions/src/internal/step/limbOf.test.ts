import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { limbOf } from "./limbOf";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

describe("step/limbOf", () => {
  const holds = { left: "mug", right: "key" };
  const context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { subject: "walker", offset: 0 };

  test("maps arm, leg, and held effectors to their carrying limb", () => {
    assert.equal(requireMotionValue(limbOf(context, { type: "hand", side: "left" }, holds)), "leftArm");
    assert.equal(requireMotionValue(limbOf(context, { type: "elbow", side: "right" }, holds)), "rightArm");
    assert.equal(requireMotionValue(limbOf(context, { type: "forearm", side: "left" }, holds)), "leftArm");
    assert.equal(requireMotionValue(limbOf(context, { type: "foot", side: "right" }, holds)), "rightLeg");
    assert.equal(requireMotionValue(limbOf(context, { type: "knee", side: "left" }, holds)), "leftLeg");
    assert.equal(requireMotionValue(limbOf(context, { type: "shin", side: "right" }, holds)), "rightLeg");
    assert.equal(requireMotionValue(limbOf(context, { type: "held", prop: "mug", site: "grip" }, holds)), "leftArm");
    assert.equal(requireMotionValue(limbOf(context, { type: "held", prop: "key", site: "grip" }, holds)), "rightArm");
  });

  test("refuses unheld props and trunk/head/worn effectors on the goals axis", () => {
    for (const effector of [
      { type: "held", prop: "unheld", site: "grip" } as const,
      { type: "head" } as const,
      { type: "pelvis" } as const,
      { type: "chest" } as const,
      { type: "back" } as const,
      { type: "worn", prop: "hat" } as const,
    ]) {
      const outcome: ReturnType<typeof limbOf> = limbOf(context, effector, holds);
      assert.equal(outcome.success, false);
      assert.equal(outcome.value, null);
      const [error] = outcome.errors;
      assert.equal(error?.kind, "parameter");
      assert.equal(error.axis, "goals");
      assert.equal(error.value, effector.type);
    }
  });
});
