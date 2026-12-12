import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineCompositionPose,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieConstraintError,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionMeetingTiming,
  IAutoMovieVector3,
} from "@automovie/interface";

import { GET_UP_POSES } from "../../floor-support/recovery/GET_UP_POSES";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import {
  SUPPORT_ASSIST_CONTACTS,
} from "../../locomotion/SUPPORT_ASSIST_CONTACTS";
import { SUPPORT_ASSIST_ROLES } from "../../locomotion/SUPPORT_ASSIST_ROLES";
import {
  prepareSupportKeyPreferred,
} from "../../locomotion/prepareSupportKeyPreferred";
import { supportAssistStep } from "../../locomotion/supportAssistStep";
import {
  HUMAN_TARGET_DEFAULTS,
} from "../../reference-frames/HUMAN_TARGET_DEFAULTS";
import type { Phase } from "./Phase";
import { posture } from "./posture";
import { prepareShoulder } from "./prepareShoulder";
import { prepareSquat } from "./prepareSquat";
import { reach } from "./reach";

/*
 * The common hand trajectory of two supports during an assisted rise. First the
 * helper takes the supported person's displayed palm where it lies. Then both
 * bring the clasp up through sitting as the helped person takes weight on the
 * feet. The ordinary support planner owns the transitions.
 */

/**
 * Build a meeting from the lying palm and the two subsequent shoulder
 * configurations.
 */
export function kind(side: AutoMovieHumanSide): IAutoMovieMotionMeetingKind {
  const left: boolean = side === "left";
  const step: number = supportAssistStep();
  return {
    name: `support-assist:${side}`,
    roles: SUPPORT_ASSIST_ROLES,
    contacts: {
      take: HUMAN_TARGET_DEFAULTS.ahead,
      seat: HUMAN_TARGET_DEFAULTS.ahead,
      lift: HUMAN_TARGET_DEFAULTS.ahead,
    },
    timing: (): IAutoMovieMotionMeetingTiming => ({
      ready: step,
      stroke: 2 * step,
      relax: SUPPORT_ASSIST_CONTACTS.length * step,
    }),
    placeResult: (
      roles: readonly IAutoMovieMotionMeetingRole[],
    ): IAutoMovieMotionMeetingKind.IPlacementResult => {
      const helped: IAutoMovieMotionMeetingRole = roles.find(
        (r: IAutoMovieMotionMeetingRole): boolean => r.name === "helped",
      )!;
      const helper: IAutoMovieMotionMeetingRole = roles.find(
        (r: IAutoMovieMotionMeetingRole): boolean => r.name === "helper",
      )!;
      const entry: IAutoMovieMotionHumanPosture = posture(helped);
      const hip: IAutoMovieVector3 =
        helped.bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
      const seat: IAutoMovieVector3 = { x: hip.x, y: 0, z: hip.z };
      const sitting: IAutoMovieMotionHumanPosture = prepareSupportKeyPreferred(
        helped.body,
        entry,
        {
          contacts: [{ part: "seat", kind: "bear" }],
          prefer: GET_UP_POSES.sit,
        },
      )(entry, (): IAutoMovieVector3 => seat);

      // The helper stays on the same planted feet through both keys.
      const standing: IAutoMovieMotionHumanPosture = posture(helper);
      const hold: IAutoMovieVector3 = prepareShoulder(
        helper.body,
        left,
      )(prepareSquat(helper.body, standing)(standing));
      const shoulder: (at: IAutoMovieMotionHumanPosture) => IAutoMovieVector3 =
        prepareShoulder(helped.body, left);
      const frame: IAutoMovieHumanoidSurfaces.IFrame = left
        ? helped.body.surfaces.regions.palmLeft
        : helped.body.surfaces.regions.palmRight;
      const take: IAutoMovieVector3 =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
          frame,
        )(helped.bones[AutoMovieEngineBoneIndex[frame.bone]]!);
      const prepared = AutoMovieEngineCompositionPose.prepareMutualGoal({
        a: reach(helped),
        b: reach(helper),
      });
      if (!prepared.success) return failed("seat", prepared.errors, { take });
      const sittingGoal = prepared.value(shoulder(sitting), hold);
      if (!sittingGoal.success) return failed("seat", sittingGoal.errors, { take });
      const seated = { take, seat: sittingGoal.value.point };
      const liftingGoal = prepared.value(shoulder(prepareSquat(helped.body, entry)(sitting)), hold);
      if (!liftingGoal.success) return failed("lift", liftingGoal.errors, seated);
      return { success: true, value: { ...seated, lift: liftingGoal.value.point } };
    },
  };

  function failed(
    phase: Phase,
    errors: readonly IAutoMovieConstraintError[],
    value: Record<string, IAutoMovieVector3>,
  ): IAutoMovieMotionMeetingKind.IPlacementResult {
    return {
      success: false,
      value,
      errors: errors.map((source) => toHumanMotionError({
        kind: "reach", axis: `assist.${phase}`, value: source.value, feasible: source.feasible ?? null,
        reason: source.reason, fix: source.fix, source,
      }, undefined, source.location?.point)),
    };
  }
}
