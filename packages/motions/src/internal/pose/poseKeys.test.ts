import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { readHumanBone } from "../body-kinematics/readHumanBone";
import { poseKeysResult } from "./poseKeys";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("poseKeys", () => {
  let context: IAutoMovieMotionHumanActionContext;
  let phases: IAutoMovieMotionHumanPhases;
  // The lumbar joint's flexion range end, degrees.
  let end: number;
  beforeAll(async () => {
    const body = await humanFixtureBody("m-average");
    context = motionActionContext(body, {});
    phases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 0.6, hold: 0.5, release: 0.4 }));
    end = AutoMovieEngineKinematics.getConstraint("spine", readHumanBone(body, "spine")?.constraint ?? null)!
      .flexion!.max;
  });

  /** Keys of the entry posture with the spine flexed by each angle, at the instants. */
  function keys(
    angles: readonly number[],
    at: readonly IAutoMovieMotionHumanPhases.Instant[],
  ): IAutoMovieMotionHumanPose.IKeys {
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    return {
      phases,
      keys: angles.map((degrees: number, i: number): IAutoMovieMotionHumanPose.IKey => ({
        time: at[i]!,
        posture: { ...entry, joints: { ...entry.joints, spine: [degrees, 0, 0] } },
      })),
    };
  }

  test("admits keys inside the range whose path stays between them", () => {
    for (const [angles, at] of [
      // A fast rise onto a slow one.
      [[0, end - 0.5, end - 0.4], ["start", "contact", "end"]],
      // The rise held over its last two keys.
      [[0, end - 0.5, end - 0.5], ["start", "contact", "end"]],
      // One minimum-jerk segment.
      [[0, end - 0.5], ["start", "contact"]],
      // An even rise.
      [[0, (end - 0.5) / 2, end - 0.5], ["start", "contact", "end"]],
    ] as const)
      requireMotionValue(poseKeysResult(context, keys(angles, at)));
  });

  test("refuses a key past the range on that key's posture with the range, never clamping it", () => {
    const result: ReturnType<typeof poseKeysResult> =
      poseKeysResult(context, keys([0, end + 5], ["start", "contact"]));
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.kind, "parameter");
    assert.equal(result.errors[0]?.axis, "keys[1].posture");
    assert.ok(result.errors[0]?.feasible?.kind === "range");
    assert.equal(result.errors[0].feasible.maximum, end);
  });

  test("refuses a key that changes the limb goals or states a lying attitude alone", () => {
    const base = keys([0, 10], ["start", "contact"]);
    const second = base.keys[1]!;
    const cases: [IAutoMovieMotionHumanPose.IKey, string][] = [
      [
        {
          ...second,
          posture: {
            ...second.posture,
            limbs: { leftArm: { point: { x: 0, y: 1, z: 0 }, bend: { x: 0, y: 0, z: -1 } } },
          },
        },
        "keys[1].posture.limbs",
      ],
      [{ ...second, lying: { yaw: 0, turn: 0 } }, "keys[1].lying"],
    ];
    for (const [changed, axis] of cases) {
      const result: ReturnType<typeof poseKeysResult> =
        poseKeysResult(context, { ...base, keys: [base.keys[0]!, changed] });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.kind, "parameter");
      assert.equal(result.errors[0]?.axis, axis);
    }
  });
});
