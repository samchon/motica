import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionMeeting,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanMeeting,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanReach,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

/** Closed index and middle fingers, clinical degrees. */
const FINGERS: IAutoMovieMotionHumanPosture["joints"] = {
  rightIndexProximal: [40, 0, 0],
  rightIndexIntermediate: [45, 0, 0],
  rightMiddleProximal: [40, 0, 0],
  rightMiddleIntermediate: [45, 0, 0],
};

describe("AutoMovieMotionHumanReach.openPalmReturn clasp", () => {
  /**
   * Close the hand on the target and pump it about the target.
   *
   * Scenarios:
   *
   * 1. The open palm meets the handshake meeting's frame at `ready` and again
   *    at `relax`, where the pump is at rest.
   * 2. Two pumps of 25 mm over a 0.8 s hold put the palm 0.854 of the
   *    amplitude below the target at 6/16 of the hold and above it at 10/16,
   *    the peaks of the sin-squared enveloped sine.
   * 3. Mid-hold the digits hold the given closed angles; at `ready` they do
   *    not.
   * 4. A fractional or zero count, a zero amplitude and an amplitude beyond
   *    the arm refuse on `clasp.pump.count` and `clasp.pump.amplitude`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the arrival, the pump's peaks, the closed digits and each refusal axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public command prepares a standing arm toward a shared meeting and is read through the public evaluator.
   * @evidence contracts/development/testing.md#independent-expectations The peak heights follow from the documented envelope at the key ratios; the digit angles are the given ones.
   */
  test("closes the hand on the target and pumps it about the target", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const bones0: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      standing.entry.pose,
    );
    const shoulder: IAutoMovieVector3 =
      bones0[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const left: IAutoMovieVector3 =
      bones0[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
    const site: IAutoMovieVector3 = {
      x: (shoulder.x + left.x) / 2,
      y: shoulder.y - body.measure.upperArm,
      z: shoulder.z + body.measure.forearm,
    };
    const meeting: IAutoMovieMotionMeeting = {
      kind: "handshake",
      frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
      contacts: { initiator: site, responder: site },
      normals: {
        initiator: { x: 1, y: 0, z: 0 },
        responder: { x: -1, y: 0, z: 0 },
      },
      instants: { ready: 0.65, stroke: 0.65, relax: 1.45 },
      roles: [
        { name: "initiator", subject: "a" },
        { name: "responder", subject: "b" },
      ],
      solid: true,
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: "a", meeting: () => ({ success: true, value: meeting }) },
    );
    const shared: IAutoMovieMotionHumanMeeting.IShared =
      requireMotionValue(AutoMovieMotionHumanMeeting.share(context, {
        kind: "handshake",
        roles: [
          { name: "initiator", subject: "a", side: "right" },
          { name: "responder", subject: "b", side: "right" },
        ],
      }));
    const frame = shared.frames.initiator!;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "ready" | "relax"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult<"approach" | "ready" | "relax">(
      context,
      {
        phases: [
          { name: "approach", length: 0.65, fixed: true, event: false },
          { name: "ready", length: 0.8, fixed: true },
          { name: "relax", length: 0.65, fixed: true },
        ],
      },
    ));
    function part(clasp: IAutoMovieMotionHumanReach.IOpenPalmClasp): ReturnType<typeof AutoMovieMotionHumanReach.openPalmReturn> {
      return AutoMovieMotionHumanReach.openPalmReturn(context, {
        side: "right",
        phases,
        time: "ready",
        holdEnd: "relax",
        frame,
        clasp,
      });
    }
    const amplitude: number = 0.025;
    const prepared: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, {
          phases,
          releaseArm: "right",
        }),
        parts: [requireMotionValue(part({ fingers: FINGERS, pump: { count: 2, amplitude } }))],
      }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const posture = (t: number): IAutoMovieMotionHumanPosture =>
      read(t, [], undefined, context.entry.posture);
    const palm = (t: number): IAutoMovieVector3 => {
      const wrist = body.poseResolution.resolveMap(display(posture(t)))[
        AutoMovieEngineBoneIndex.rightHand
      ]!;
      return AutoMovieEngineRigidTransform.preparePoint({
        position: wrist.worldPosition,
        rotation: wrist.worldRotation,
      })(body.surfaces.sockets.palmRight.point);
    };
    const ready: number = phases.time("ready");
    const relax: number = phases.time("relax");
    for (const t of [ready, relax])
      assert.ok(
        vclose(palm(t), frame.position, 0.005),
        `palm on the target at ${t} s: ${JSON.stringify(palm(t))}`,
      );
    const peak: number = Math.sin((3 * Math.PI) / 8) ** 2 * amplitude;
    for (const [share, sign] of [[6 / 16, -1], [10 / 16, 1]] as const) {
      const t: number = ready + share * (relax - ready);
      assert.ok(
        vclose(
          palm(t),
          { ...frame.position, y: frame.position.y + sign * peak },
          0.004,
        ),
        `pump peak ${sign} at ${t} s: ${JSON.stringify(palm(t))}`,
      );
    }
    const mid: IAutoMovieMotionHumanPosture = posture((ready + relax) / 2);
    for (const [bone, angles] of Object.entries(FINGERS))
      assert.ok(
        nclose(mid.joints[bone as AutoMovieHumanoidBone]![0], angles[0], 1e-6),
        `${bone} closed mid-hold`,
      );
    assert.ok(
      !nclose(posture(ready).joints.rightIndexProximal?.[0] ?? 0, 40, 1),
      "the digits arrive open",
    );

    for (const [clasp, axis, admitsApproach] of [
      [{ fingers: FINGERS, pump: { count: 1.5, amplitude } }, "clasp.pump.count", false],
      [{ fingers: FINGERS, pump: { count: 0, amplitude } }, "clasp.pump.count", false],
      [{ fingers: FINGERS, pump: { count: 2, amplitude: 0 } }, "clasp.pump.amplitude", false],
      [{ fingers: FINGERS, pump: { count: 2, amplitude: 1.5 } }, "clasp.pump.amplitude", true],
    ] as const) {
      const declined: ReturnType<typeof part> = part(clasp);
      assert.equal(readMotionFinding(declined).axis, axis);
      if (!admitsApproach) assert.equal(declined.value, null);
      else {
        assert.ok(declined.value !== null && declined.value.tracks.length > 0);
        assert.ok(declined.value.tracks.every(({ end }): boolean => end === ready));
      }
    }
  });
});
