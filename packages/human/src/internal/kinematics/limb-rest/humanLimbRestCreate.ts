import type {
  AutoMovieHumanSide,
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanArmBones,
  IAutoMovieHumanArmPrior,
  IAutoMovieHumanFootBones,
  IAutoMovieHumanHandBones,
  IAutoMovieHumanLegBones,
  IAutoMovieHumanLegConstruction,
  IAutoMovieHumanLimbRest,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanArmBonesPlace } from "../../arm/arm-bones/humanArmBonesPlace";
import { HUMAN_ARM_PRIOR_PRIOR } from "../../arm/arm-prior/HUMAN_ARM_PRIOR_PRIOR";
import { humanFootBonesOf } from "../../foot/foot-bones/humanFootBonesOf";
import { HUMAN_FOOT_PRIOR_PRIOR } from "../../foot/foot-prior/HUMAN_FOOT_PRIOR_PRIOR";
import { humanHandBonesOf } from "../../hand/hand-bones/humanHandBonesOf";
import { humanHandBonesSided } from "../../hand/hand-bones/humanHandBonesSided";
import { humanLegBonesOf } from "../../leg/leg-bones/humanLegBonesOf";
import { humanBodyFrameSkeletalAnkleForward } from "../body-frame/humanBodyFrameSkeletalAnkleForward";

/**
 * Own one invocation's actual sided numerical rest records, without a whole
 * skeleton.
 */
export function humanLimbRestCreate(
  input: IAutoMovieHumanLimbRest.IAdmittedInput,
): IAutoMovieHumanLimbRest.IAdmittedOutput;
export function humanLimbRestCreate(
  input: IAutoMovieHumanLimbRest.IInput,
): IAutoMovieHumanLimbRest.IOutput;
export function humanLimbRestCreate(
  input: IAutoMovieHumanLimbRest.IInput,
): IAutoMovieHumanLimbRest.IOutput {
  const arms: Map<AutoMovieHumanSide, IAutoMovieHumanLimbRest.IArm> =
    new Map();
  const legs: Map<AutoMovieHumanSide, IAutoMovieHumanLimbRest.ILeg> =
    new Map();
  return {
    arm(side: AutoMovieHumanSide): IAutoMovieResult<IAutoMovieHumanLimbRest.IArm, IAutoMovieGeometryError, null> {
      const previous: IAutoMovieHumanLimbRest.IArm | undefined =
        arms.get(side);
      if (previous !== undefined) return { success: true, value: previous };

      // Place the canonical arm from its direct attachment, then reflect
      // its rest/material data once; no adjoining source supplies a point.
      const attached = input.shoulder();
      if (!attached.success) return attached;
      const attachment = attached.value;
      const sign: 1 | -1 = side === "left" ? 1 : -1;
      const prior: IAutoMovieHumanArmPrior.IArm =
        HUMAN_ARM_PRIOR_PRIOR.arm;
      const original: IAutoMovieHumanArmBones.IBones =
        humanArmBonesPlace(
          attachment.glenohumeral,
          unit(prior.upper),
          unit(prior.lower),
          input.arms.upper,
          input.arms.lower,
          attachment.shoulder[1] - attachment.glenohumeral[1],
        );
      const hand: IAutoMovieHumanHandBones.IOutput =
        humanHandBonesSided(
          humanHandBonesOf(
            original.wrist,
            input.arms[side],
            input.sex,
            input.arms.scale,
            input.diagnostics,
          ),
          sign,
        );
      function reflect(p: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
        return [p[0], p[1], sign * p[2]];
      }
      const actual: IAutoMovieHumanLimbRest.IArm = {
        bones: {
          shoulder: reflect(original.shoulder),
          elbow: reflect(original.elbow),
          wrist: reflect(original.wrist),
        },
        hand,
        projection: attachment.shoulder[1] - attachment.glenohumeral[1],
      };
      arms.set(side, actual);
      return { success: true, value: actual };
    },
    leg(side: AutoMovieHumanSide): IAutoMovieHumanLimbRest.ILeg {
      const previous: IAutoMovieHumanLimbRest.ILeg | undefined =
        legs.get(side);
      if (previous !== undefined) return previous;

      // FootBones owns an ankle at local XZ zero. The leg's explicit
      // nominal ankle placement supplies the sole world translation.
      const foot: IAutoMovieHumanFootBones.IBones =
        humanFootBonesOf(
          input.feet[side],
          side === "left" ? 1 : -1,
        ).bones;
      const actual: IAutoMovieHumanLimbRest.ILeg = {
        ...leg(
          input.stature,
          input.legs,
          side,
          foot.ankle[1],
          input.hipForward,
        ),
        foot,
      };
      legs.set(side, actual);
      return actual;
    },
  };
}

/**
 * Place one leg from public dimensions and its common frame datum.
 */
function leg(
  stature: number,
  inputs: IAutoMovieHumanLegConstruction.IInputs,
  side: "left" | "right",
  ankleHeight: number,
  hipForward: number,
): IAutoMovieHumanLimbRest.ILegPlacement {
  const sign: number = side === "left" ? 1 : -1;
  const ankleForward: number = humanBodyFrameSkeletalAnkleForward(
    inputs.fat,
    inputs.muscularity,
    inputs.scale,
  );
  const joints: IAutoMovieHumanLegBones.IBones = humanLegBonesOf({
    stature,
    scale: inputs.scale,
    ankleHeight,
    medial: HUMAN_FOOT_PRIOR_PRIOR.malleoli.medial.height,
    hipForward,
    ankleForward,
  });
  function reflect(point: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
    return [point[0], point[1], sign * point[2]];
  }
  return {
    hip: reflect(joints.hip),
    knee: reflect(joints.knee),
    ankle: reflect(joints.ankle),
    shift: [joints.ankle[0], sign * joints.ankle[2]],
  };
}

/**
 * Normalize the original observed bind directions.
 */
function unit(direction: readonly number[]): AutoMovieVector3Tuple {
  const length: number = Math.hypot(...direction);
  if (length <= 0)
    throw new Error("An arm bind direction must have positive length");
  return [
    direction[0]! / length,
    direction[1]! / length,
    direction[2]! / length,
  ];
}
