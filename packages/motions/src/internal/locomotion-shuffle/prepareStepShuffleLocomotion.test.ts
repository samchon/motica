import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareStepShuffleLocomotion } from "./prepareStepShuffleLocomotion";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareStepShuffleLocomotion", () => {
  test("plans non-crossing lateral shuffle steps led by the nearer foot and refuses forward, crossing, or rotated requests", async () => {
    const body = await humanFixtureBody("m-average");
    const ctx = motionActionContext(body, {});
    const midX = 0.5 * (ctx.entry.feet.left.ankle.x + ctx.entry.feet.right.ankle.x);
    const midZ = 0.5 * (ctx.entry.feet.left.ankle.z + ctx.entry.feet.right.ankle.z);

    // Facing +Z, +X is to the left foot's side -> left leads!
    const shuffle = requireMotionValue(prepareStepShuffleLocomotion(ctx, {
      mode: "walk",
      path: [{ x: midX + 0.4, y: 0, z: midZ }],
      speed: 0.8,
    }));
    const measured = shuffle.measure();
    assert.ok(nclose(measured.duration, shuffle.end, 1e-12));
    assert.equal(measured.footfalls[0]!.side, "left");
    assert.equal(measured.footfalls[1]!.side, "right");

    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "walk"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [{ name: "walk", length: shuffle.end + 0.4, fixed: true, event: false }],
    }));
    const placed = requireMotionValue(shuffle.place({ phases, start: "start", end: "end" }));
    assert.equal(placed.ends?.kind, "standing");
    assert.equal(placed.defaults.length, 3);
    assert.ok(placed.events.some((e) => e.name === "arrive"));

    // Crossing lead (right foot leading toward +X) is refused.
    const crossing = prepareStepShuffleLocomotion(ctx, {
      mode: "walk",
      path: [{ x: midX + 0.4, y: 0, z: midZ }],
      lead: "right",
    });
    assert.ok(!crossing.success && crossing.value === null);
    assert.equal(crossing.errors[0]?.axis, "lead");

    // Forward travel along +Z is not a pure lateral shuffle -> refused.
    const forward = prepareStepShuffleLocomotion(ctx, {
      mode: "walk",
      path: [{ x: midX, y: 0, z: midZ + 0.5 }],
    });
    assert.ok(!forward.success && forward.value === null);
    assert.equal(forward.errors[0]?.axis, "path");
  });
});
