import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieGeometryError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { joints } from "./selective-set-down-grip/joints";
import { opposedPads } from "./selective-set-down-grip/opposedPads";

/** A box held between the actual opposed pads, in the wrist's frame. */
export function prepareSelectiveSetDownPinch(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  shape: IAutoMoviePhysicalShapeBox,
): IAutoMovieResult<Pick<IAutoMovieMotionHumanHand.IPinched, "joints" | "item"> | undefined, IAutoMovieGeometryError | IAutoMovieMotionError, null> {
  const fitted: ReturnType<typeof opposedPads> = opposedPads(body, side, shape, {
    skeleton: body.skeleton.id,
    root: null,
    joints: joints(HumanHandShape(side, "flat")),
  });
  if (!fitted.success) return fitted;
  const fit: NonNullable<typeof fitted.value> | undefined = fitted.value;
  if (fit === undefined) return { ...fitted, value: undefined };
  const wrist: `${AutoMovieHumanSide}Hand` = `${side}Hand`;
  const shown: IAutoMovieResolvedBone = preparePoseBones(body, [wrist])(fit.pose)[
    AutoMovieEngineBoneIndex[wrist]
  ]!;
  const item: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(
    AutoMovieEngineRigidTransform.bone(shown),
  )(fit.frame);
  const shaped: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const joint of fit.pose.joints)
    shaped[joint.bone] = [
      joint.flexion ?? 0,
      joint.abduction ?? 0,
      joint.twist ?? 0,
    ];
  return { ...fitted, value: { item, joints: shaped } };
}
