import assert from "node:assert/strict";
import type { IAutoMovieMotionHumanContactWindow, IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import { describe, test } from "vitest";

import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanReaction } from "./AutoMovieMotionHumanReaction";

/**
 * @evidence contracts/development/common.md#meaningful-documentation The checks name the slipping heel, the opposite support and the fixed cue order.
 * @evidence contracts/development/testing.md#behavioral-verification Prepare the public reaction and inspect the placed leg and support windows, then exercise its unsupported and reversed inputs.
 * @evidence contracts/development/testing.md#independent-expectations The authored duration fixes the bearing window; level ground and the other leg's full plant follow from the incident's contact description.
 */
describe("AutoMovieMotionHumanReaction.slipOnIce", () => {
  const slip: AutoMovieMotionHumanReaction.IIceSlip = {
    side: "right", travel: 0.035, slip: 0.25, recover: 0.5, lean: 5,
  };

  test("lets exactly one heel bear and replant on the authored clock", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, slip);
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanReaction.slipOnIce(context));
    assert.equal(plan.decisive, "slipped");
    assert.deepEqual(plan.events.filter(({ name }) =>
      name === "slipped" || name === "caught" || name === "recovered"), [
      { name: "slipped", time: 0 }, { name: "caught", time: 0.25 }, { name: "recovered", time: 0.75 },
    ]);
    const feet = plan.contacts.filter(({ part }) => part === "leftFoot" || part === "rightFoot");
    assert.ok(feet.some(({ part, kind, start, end }) =>
      part === "leftFoot" && kind === "plant" && start === 0 && end === 1));
    assert.deepEqual(feet.filter(({ part }) => part === "rightFoot").map(({ kind, socket, start, end }) =>
      [kind, socket, start * plan.end, end * plan.end]), [
      ["bear", "heel", 0, 0.25], ["plant", "heel", 0.25, 0.75],
    ]);
    assert.ok(plan.tracks.some((track) => track.type === "limb" && track.limb === "rightLeg"));
  });

  test("refuses zero travel and a non-ground entry", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, slip);
    const base: IAutoMovieMotionHumanContactWindow.ISupport = { kind: "prop", subject: "deck" };
    const unsupported = { ...context, entry: { ...context.entry, supports: [
      { part: "rightFoot" as const, kind: "plant" as const, support: base },
      { part: "leftFoot" as const, kind: "plant" as const, support: base },
    ] } };
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanReaction.slipOnIce({ ...context, params: { ...slip, travel: 0 } }))?.axis, "travel");
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanReaction.slipOnIce(unsupported))?.axis, "support");
  });
});
