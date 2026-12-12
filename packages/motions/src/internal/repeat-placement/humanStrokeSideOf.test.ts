import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { humanStrokeSideOf } from "./humanStrokeSideOf";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("humanStrokeSideOf", async () => {
  const body = await humanFixtureBody("m-average");
  const context = motionActionContext(body, {}, { holds: { right: "brush" } });

  test("reads a hand's or foot's own side", () => {
    assert.equal(requireMotionValue(humanStrokeSideOf(context, { type: "hand", side: "left" })), "left");
    assert.equal(requireMotionValue(humanStrokeSideOf(context, { type: "foot", side: "right" })), "right");
  });

  test("reads a held prop's side from the hand that holds it", () => {
    assert.equal(requireMotionValue(humanStrokeSideOf(context, { type: "held", prop: "brush" })), "right");
  });

  test("refuses a prop no hand holds as an affordance", () => {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanStrokeSideOf(context, { type: "held", prop: "cup" }));
    assert.deepEqual([error.kind, error.axis, error.value], ["affordance", "effector.prop", "cup"]);
  });

  test("refuses an effector that does not stroke as a parameter", () => {
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanStrokeSideOf(context, { type: "knee", side: "left" }));
    assert.deepEqual([error.kind, error.axis, error.value], ["parameter", "effector", "knee"]);
    assert.equal(error.reason, "a stroke moves a hand, a held prop or a foot, not a knee");
  });
});
