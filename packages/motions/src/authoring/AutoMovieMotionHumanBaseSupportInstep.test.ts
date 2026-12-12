import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  AutoMovieHumanoidSocket,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

/** A missing named deck and an inadmissible foot are independent findings. */
test("keeps the missing support and the other foot's invalid bearing", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 5 });
  const phases: IAutoMovieMotionHumanPhases<"start" | "hold" | "end"> =
    requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: 1, still: true }],
    }));
  const result: ReturnType<typeof AutoMovieMotionHumanBase.support<"start" | "hold" | "end">> =
    AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts: [
        { effector: { type: "foot", side: "left" }, target: { type: "site", entity: "cart", site: "deck" } },
        { effector: { type: "foot", side: "right", point: "instep" }, target: { type: "root" } },
      ],
    });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis), [
    "prop", "contacts[1].effector.point",
  ]);
  assert.equal(result.errors[0]?.value, "cart");
  assert.equal(result.errors[0]?.location?.filmTime, 5);
});

describe("AutoMovieMotionHumanBase.support instep", () => {
  /**
   * Refuse a support that bears on the instep and keep the sole and the ball.
   *
   * Scenarios:
   *
   * 1. Both feet bear on the floor at their entry soles, then the left on its
   *    ball: the support prepares without a refusal.
   * 2. The left foot names the instep, the top of the foot: the support is
   *    refused `parameter` on `contacts[0].effector.point`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the accepted bearing points and the refused instep axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public support command prepares the controls and returns the typed refusal.
   * @evidence contracts/development/testing.md#independent-expectations The instep is the foot's top surface, so no support bears on it, and the refusal names the first contact's point.
   */
  test("refuses an instep support and keeps the sole and the ball", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: 1, still: true }],
    }));
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const floor = (name: AutoMovieHumanoidSocket): IAutoMovieMotionFrameTargetWorld => {
      const socket = body.surfaces.sockets[name];
      return {
        type: "world",
        transform: {
          position: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
            socket,
          )(bones[AutoMovieEngineBoneIndex[socket.bone]]!),
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      };
    };
    const right: IAutoMovieMotionHumanBase.ISupportContact<"start" | "hold" | "end"> = {
      effector: { type: "foot", side: "right" },
      target: floor("soleRight"),
    };
    const support = (
      left: IAutoMovieMotionHumanBase.ISupportContact<"start" | "hold" | "end">,
    ) => AutoMovieMotionHumanBase.support(context, { phases, contacts: [left, right] });

    for (const left of [
      { effector: { type: "foot", side: "left" }, target: floor("soleLeft") },
      { effector: { type: "foot", side: "left", point: "ball" }, target: floor("ballLeft") },
    ] as const)
      assert.ok(support(left).success, `${left.effector.point ?? "sole"} bears`);

    const refused: IAutoMovieMotionError = readMotionFinding(support({
      effector: { type: "foot", side: "left", point: "instep" },
      target: floor("instepLeft"),
    }));
    assert.equal(refused?.kind, "parameter");
    assert.equal(refused.path, "contacts[0].effector.point");
  });
});
