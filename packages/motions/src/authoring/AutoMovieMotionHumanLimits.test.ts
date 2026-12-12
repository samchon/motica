import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanBody,
  AutoMovieMotionHumanLimits,
  AutoMovieMotionHumanPhases,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/**
 * Pins joint narrowing from the command through the prepared motion and body.
 *
 * Scenarios:
 *
 * 1. Fixed phases of 0.5, 1 and 0.5 s bound the middle half of elbow flexion.
 * 2. The full joint range and an instantaneous window are admitted.
 * 3. Composition carries the same limit without adding tracks or events.
 * 4. Either wider endpoint, an empty twist and a reversed window are refused.
 * 5. Narrowing keeps the body's measure and starts from its original rig.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the carried limit, accepted boundaries, refusal conditions and body narrowing.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the package exports on a stored body and composes the part with the entry base.
 * @evidence contracts/development/testing.md#independent-expectations The stored forearm has no rig constraint. The default elbow flexion is 0 to 150 degrees, giving quartiles of 37.5 and 112.5 degrees. Phase sums give the window from 0.5 to 1.5 seconds.
 */
describe("limits narrow", () => {
  /** The fixed phase boundaries used by the narrowing requests. */
  type Instant = "a" | "b" | "c" | "start" | "end";

  test("Pins joint narrowing from the command through the prepared motion and body", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<Instant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "a", length: 0.5, fixed: true, event: false },
          { name: "b", length: 1, fixed: true, event: false },
          { name: "c", length: 0.5, fixed: true, event: false },
        ],
      }));
    const own: IAutoMovieMotionHumanLimits.IJoint = {
      flexion: { minimum: 0, maximum: 150 },
      abduction: { minimum: 0, maximum: 0 },
      twist: { minimum: -90, maximum: 90 },
    };
    const middle: IAutoMovieMotionHumanLimits.IJoint = {
      ...own,
      flexion: { minimum: 37.5, maximum: 112.5 },
    };

    /** Use the same occurrence and phases for each requested joint window. */
    function narrow(
      joint: IAutoMovieMotionHumanLimits.IJoint,
      start: Instant = "b",
      end: Instant = "c",
    ): ReturnType<typeof AutoMovieMotionHumanLimits.narrow> {
      return AutoMovieMotionHumanLimits.narrow(context, {
        phases,
        joints: { leftLowerArm: joint },
        start,
        end,
      });
    }

    function accepted(result: ReturnType<typeof narrow>): IAutoMovieMotionHumanPreparedPart {
      assert.ok(result.success);
      return result.value;
    }

    const part: IAutoMovieMotionHumanPreparedPart = accepted(narrow(middle));
    assert.deepEqual(part.limits, [
      { start: 0.5, end: 1.5, joints: { leftLowerArm: middle } },
    ], "one limit from 0.5 to 1.5 s");
    assert.deepEqual([
        part.tracks.length,
        part.inputs.length,
        part.events.length,
        part.contacts.length,
        part.claims.length,
        part.defaults.length,
        part.variations.length,
        part.modifiers?.length ?? 0,
      ], [0, 0, 0, 0, 0, 0, 0, 0], "the limit writes no motion or report entries");
    assert.deepEqual(accepted(narrow(own)).limits, [
      { start: 0.5, end: 1.5, joints: { leftLowerArm: own } },
    ], "the full body range is accepted");
    assert.deepEqual(accepted(narrow(own, "b", "b")).limits, [{ start: 0.5, end: 0.5, joints: { leftLowerArm: own } }], "one instant is accepted");

    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases });
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [part],
      }));
    assert.deepEqual(motion.limits, part.limits, "the prepared motion carries the same limit");

    function refused(result: ReturnType<typeof narrow>): IAutoMovieMotionError {
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors.length, 1);
      return result.errors[0]!;
    }

    const wider: IAutoMovieMotionError = refused(
      narrow({ ...own, flexion: { minimum: 0, maximum: 150 + 1e-6 } }),
    );
    const lower: IAutoMovieMotionError = refused(
      narrow({ ...own, flexion: { minimum: -1e-6, maximum: 150 } }),
    );
    const empty: IAutoMovieMotionError = refused(
      narrow({ ...own, twist: { minimum: 10, maximum: -10 } }),
    );
    const reversed: IAutoMovieMotionError = refused(
      narrow(middle, "c", "b"),
    );
    const both: ReturnType<typeof narrow> =
      narrow({ ...own, twist: { minimum: 10, maximum: -10 } }, "c", "b");
    assert.ok(!both.success);
    assert.equal(both.value, null);
    assert.deepEqual(both.errors.map((error: IAutoMovieMotionError): string => error.axis),
      ["to", "joints.leftLowerArm.twist"]);
    assert.deepEqual([
        [wider?.kind, wider?.axis],
        [lower?.kind, lower?.axis],
        [empty?.kind, empty?.axis],
        [reversed?.kind, reversed?.axis],
      ], [
        ["parameter", "joints.leftLowerArm.flexion"],
        ["parameter", "joints.leftLowerArm.flexion"],
        ["parameter", "joints.leftLowerArm.twist"],
        ["parameter", "to"],
      ], "refused parameter axes");
    assert.deepEqual(wider?.feasible, {
        kind: "range",
        minimum: 0,
        maximum: 150,
        unit: "degrees",
      }, "widening reports the uncast flexion range");

    const narrowed: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.narrow(
      body,
      {
        leftLowerArm: middle,
      },
    );
    const before: IAutoMovieMotionHumanLimits =
      AutoMovieMotionHumanLimits.of(context);
    const read: IAutoMovieMotionHumanLimits = AutoMovieMotionHumanLimits.of({
      ...context,
      body: narrowed,
    });
    assert.deepEqual(read.joints, {
        ...before.joints,
        leftLowerArm: middle,
      }, "only the requested joint's range changes");
    const again: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.narrow(
      narrowed,
      {
        rightLowerArm: middle,
      },
    );
    assert.deepEqual(AutoMovieMotionHumanLimits.of({ ...context, body: again }).joints, { ...before.joints, rightLowerArm: middle }, "another narrowing starts from the original ranges");
    assert.ok(narrowed.measure === body.measure &&
        again.source === body &&
        AutoMovieMotionHumanBody.narrow(narrowed, {}) === body, "the measure and source are retained");
  });
});

/**
 * An explicit rig constraint replaces the default range on all three axes.
 *
 * A stored average man whose left elbow states flexion 0 to 90 degrees and no
 * abduction or twist range reads flexion 0 to 90 and both other axes locked at
 * zero, although the default table gives the forearm a twist range.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the override and the locked axes it leaves.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the ranges through the public owner after a rig override.
 * @evidence contracts/development/testing.md#independent-expectations The override states all three expected axes by hand.
 */
describe("limits of", () => {
  test("An explicit rig constraint replaces the default range on all three axes", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const narrowed: IAutoMovieMotionHumanBody = {
      ...body,
      skeleton: {
        ...body.skeleton,
        bones: body.skeleton.bones.map((bone: IAutoMovieBone): IAutoMovieBone =>
          bone.bone === "leftLowerArm"
            ? {
                ...bone,
                constraint: {
                  flexion: { min: 0, max: 90 },
                  abduction: null,
                  twist: null,
                },
              }
            : bone,
        ),
      },
    };
    const overridden: IAutoMovieMotionHumanLimits = AutoMovieMotionHumanLimits.of(
      motionActionContext(narrowed, {}),
    );
    assert.deepEqual(
      overridden.joints.leftLowerArm,
      {
        flexion: { minimum: 0, maximum: 90 },
        abduction: { minimum: 0, maximum: 0 },
        twist: { minimum: 0, maximum: 0 },
      },
      "the override replaces all clinical axes",
    );
  });
});
