import {
  AutoMovieHumanoidBone,
  IAutoMovieJointAxes,
  IAutoMovieMotion,
  type IAutoMovieHumanoidRetargetProps,
  type IAutoMovieHumanoidRetargetResult,
  type IAutoMovieHumanoidRigCharacterization,
  type IAutoMovieRestFrame,
  type IAutoMovieConstraintValidation,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineHumanoidJointAxes } from "../../kinematics/AutoMovieEngineHumanoidJointAxes";
import { AutoMovieEngineMotionRetargeting } from "../../motion/AutoMovieEngineMotionRetargeting";
import { AutoMovieEngineHumanoidRestFrame } from "../../rom/AutoMovieEngineHumanoidRestFrame";
import { AutoMovieEngineMotionValidation } from "../../validation/AutoMovieEngineMotionValidation";
import { skeletonJointAxes } from "../kinematics/joint-axes/skeletonJointAxes";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { appendNested } from "../validation-shared/appendNested";
import type { IRetargetHumanoidMotionSourceSpan } from "./IRetargetHumanoidMotionSourceSpan";
import type { IRetargetHumanoidMotionTargetSpan } from "./IRetargetHumanoidMotionTargetSpan";
import { RETARGET_EPSILON } from "./RETARGET_EPSILON";
import { characterizeRig } from "./characterizeRig";
import { collectRequiredBones } from "./collectRequiredBones";
import { restVerticalSpan } from "./restVerticalSpan";
import { retargetMotion } from "./retargetMotion";
import { validateAxes } from "./validateAxes";
import { validateBinding } from "./validateBinding";
import { validateSkeleton } from "./validateSkeleton";

/**
 * Retarget an admitted clinical clip from one normalized rig to another,
 * scaling root translation by positive explicit scale or target/source rest
 * height and preserving root rotation. Source, rig/mapping and enabled
 * static-contact or target-ROM failures return null with located findings. Dynamic ground callback
 * failures propagate, and contact residual warnings may accompany a
 * successful motion.
 */
export function retargetingRetargetHumanoidMotion(
  props: IAutoMovieHumanoidRetargetProps,
): IAutoMovieHumanoidRetargetResult {
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const requiredBones: AutoMovieHumanoidBone[] = collectRequiredBones(props);

  const sourceValidation: IAutoMovieConstraintValidation =
    AutoMovieEngineMotionValidation.validateMotion({
      motion: props.motion,
      skeleton: props.source,
    });
  appendNested(
    collector,
    sourceValidation,
    (path: string): string => path.replace("$input", "$input.motion"),
  );

  const sourceAdmitted: boolean = validateSkeleton(
    "source",
    props.source,
    requiredBones,
    collector,
  );
  const targetAdmitted: boolean = validateSkeleton(
    "target",
    props.target,
    requiredBones,
    collector,
  );
  validateBinding(
    "sourceBinding",
    props.sourceBinding,
    requiredBones,
    collector,
  );
  validateBinding(
    "targetBinding",
    props.targetBinding,
    requiredBones,
    collector,
  );
  // Resolved once: the characterization, the contact pass's source FK, and the
  // contact pass's target FK must all read the clip through the same tables,
  // with each rig's declared bone axes over the host table.
  const sourceJointAxes: Partial<
    Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>
  > = skeletonJointAxes(
    props.source,
    props.sourceJointAxes ?? AutoMovieEngineHumanoidJointAxes,
  );
  const targetJointAxes: Partial<
    Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>
  > = skeletonJointAxes(
    props.target,
    props.targetJointAxes ?? AutoMovieEngineHumanoidJointAxes,
  );
  validateAxes(
    "sourceJointAxes",
    props.sourceJointAxes ?? AutoMovieEngineHumanoidJointAxes,
    collector,
  );
  validateAxes(
    "targetJointAxes",
    props.targetJointAxes ?? AutoMovieEngineHumanoidJointAxes,
    collector,
  );
  AutoMovieEngineMotionRetargeting.validateRetargetContacts(
    props.contacts,
    props.motion.duration,
    collector,
  );

  const sourceSpan: IRetargetHumanoidMotionSourceSpan | null = sourceAdmitted
    ? restVerticalSpan(props.source)
    : null;
  const targetSpan: IRetargetHumanoidMotionTargetSpan | null = targetAdmitted
    ? restVerticalSpan(props.target)
    : null;
  // A skeleton that was not admitted has no rest height to scale by.
  const sourceHeight: number | null = sourceSpan?.height ?? null;
  const targetHeight: number | null = targetSpan?.height ?? null;
  if (sourceHeight === null || sourceHeight <= RETARGET_EPSILON)
    collector.push(
      "range",
      "$input.source.scale",
      "source skeleton rest height must be > 0 to derive root scale",
      sourceHeight,
    );
  if (targetHeight === null || targetHeight <= RETARGET_EPSILON)
    collector.push(
      "range",
      "$input.target.scale",
      "target skeleton rest height must be > 0 to derive root scale",
      targetHeight,
    );

  const rootScale: number =
    props.rootScale ??
    (sourceHeight !== null &&
    targetHeight !== null &&
    sourceHeight > RETARGET_EPSILON
      ? targetHeight / sourceHeight
      : 0);
  if (rootScale <= 0)
    collector.push(
      "range",
      "$input.rootScale",
      "rootScale must be > 0",
      props.rootScale ?? rootScale,
    );

  const admitted: IAutoMovieConstraintValidation = collector.toValidation();
  if (!admitted.success) return admitted;
  if (sourceHeight === null || targetHeight === null)
    throw new Error("An admitted retarget rig must have a prepared rest height");

  const sourceRestFrames: Partial<
    Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>
  > = props.sourceRestFrames ?? AutoMovieEngineHumanoidRestFrame;
  const targetRestFrames: Partial<
    Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>
  > = props.targetRestFrames ?? AutoMovieEngineHumanoidRestFrame;

  const source: IAutoMovieHumanoidRigCharacterization = characterizeRig({
    skeleton: props.source,
    binding: props.sourceBinding,
    height: sourceHeight,
    jointAxes: sourceJointAxes,
    restFrames: sourceRestFrames,
  });
  const target: IAutoMovieHumanoidRigCharacterization = characterizeRig({
    skeleton: props.target,
    binding: props.targetBinding,
    height: targetHeight,
    jointAxes: targetJointAxes,
    restFrames: targetRestFrames,
  });
  const scaled: IAutoMovieMotion = retargetMotion(
    props.motion,
    props.target.id,
    rootScale,
    props.id,
  );

  const contactsEnabled: boolean = props.contacts?.enabled ?? true;
  const motion: IAutoMovieMotion = contactsEnabled
    ? AutoMovieEngineMotionRetargeting.preparePreserveRetargetContacts({
        source: props.source,
        target: props.target,
        rootScale,
        sourceFloor: sourceSpan!.floor,
        sourceJointAxes,
        sourceRestFrames,
        targetJointAxes,
        targetRestFrames,
        contacts: props.contacts,
        collector,
      })({ sourceMotion: props.motion, retargeted: scaled })
    : scaled;

  const targetValidation: IAutoMovieConstraintValidation =
    AutoMovieEngineMotionValidation.validateMotion({
      motion,
      skeleton: props.target,
    });
  appendNested(collector, targetValidation, (path: string): string => path);
  const result: IAutoMovieConstraintValidation = collector.toValidation();
  const useContacts: boolean = targetValidation.success && contactsEnabled;
  if (!targetValidation.success) {
    if (result.success)
      throw new Error("The retargeting result lost its target-motion findings.");
    if (motion === scaled || !AutoMovieEngineMotionValidation.validateMotion({
      motion: scaled,
      skeleton: props.target,
    }).success)
      return result;
  }

  return {
    ...result,
    value: {
      motion: useContacts ? motion : scaled,
      characterization: {
        source,
        target,
        rootScale,
        facing: "preserve-authored",
        romPolicy: "target-override-then-default-humanoid",
        contactPolicy: useContacts
          ? "pin-source-contacts"
          : "carry-joint-angles",
        requiredBones,
      },
    },
  };
}
