import { requireMotionValue } from "../test/motions/requireMotionValue";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";
import { observeHumanReach } from "../reach-placement/observeHumanReach";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { goalAtEntry } from "./goalAtEntry";
import { stages } from "./stages";

test("a trace preserves the refusal of its moving hand goal", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {},
  );
  const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.of(
    context, { approach: 0.5, hold: 1.5, release: 0.5 },
  ));
  const goal: ReturnType<typeof goalAtEntry> = goalAtEntry(context, "rightArm", "right");
  const lost: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "target", value: "panel",
    reason: "the sliding panel left the hand", fix: "finish the trace earlier",
  }, 1);
  function observe(): ReturnType<NonNullable<HumanReachTrajectoryRead["observe"]>> {
    return { success: false, value: null, errors: [lost] };
  }
  const hand: HumanReachTrajectoryRead = Object.assign((): typeof goal => goal, { observe });
  const prepared: ReturnType<typeof stages> = stages(
    context,
    {
      phases,
      stages: [{
        type: "trace", frame: { type: "world", transform: ORIGIN },
        start: "contact", end: "release", effector: { type: "hand", side: "right" },
        path: {
          type: "polyline",
          points: [{ x: 0, y: 0, z: 0 }, { x: 0.1, y: 0, z: 0 }],
        },
      }],
    },
    "right", "arm", "relaxed", goal.point, [], [],
    (): ReturnType<Parameters<typeof stages>[8]> => ({ success: true, value: hand }),
  );
  assert.ok(prepared.success);
  const read: ReturnType<NonNullable<HumanReachTrajectoryRead["observe"]>> =
    observeHumanReach(prepared.value.read, context.entry.posture, 1);
  assert.equal(read.success, false);
  assert.equal(read.value, null);
  assert.deepEqual(read.errors, [lost]);
});
