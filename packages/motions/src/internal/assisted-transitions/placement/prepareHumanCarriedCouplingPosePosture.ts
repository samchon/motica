import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionCoupling,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanCarriedCouplingPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { prepareHumanHandGoal } from "../../hand-kinematics/prepareHumanHandGoal";
import { HumanHandShape } from "../../hand-kinematics/presets/HumanHandShape";
import type {
  ICling,
} from "./prepare-human-carried-coupling-pose-posture/ICling";
import { SECOND } from "./prepare-human-carried-coupling-pose-posture/SECOND";
import { given } from "./prepare-human-carried-coupling-pose-posture/given";
import { prepareHumanCarriedCouplingPoseKey } from "./prepareHumanCarriedCouplingPoseKey";
import { createHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/**
 * Prepare the fixed carried key and actual clinging palm geometry. Each
 * request supplies its current bearer frames.
 */
export function prepareHumanCarriedCouplingPosePosture(
  body: IAutoMovieMotionHumanBody,
  coupling: IAutoMovieMotionCoupling,
  row: IAutoMovieMotionHumanCarried.IRow,
  firstBody: IAutoMovieMotionHumanBody,
  secondBody?: IAutoMovieMotionHumanBody,
): (
  bearer: IAutoMovieMotionHumanCarriedCouplingPose.IBearer,
  second?: IAutoMovieMotionHumanCarriedCouplingPose.IBearer,
) => IAutoMovieMotionHumanPosture {
  const { anchor, bearer: carrier, key } = coupling;
  const keyPose: IAutoMovieMotionHumanPosture =
    prepareHumanCarriedCouplingPoseKey(row)(key.legs);
  const clinging: readonly IAutoMovieMotionCoupling.IContact[] =
    coupling.contacts.filter(
      ({ kind }: IAutoMovieMotionCoupling.IContact): boolean => kind === "grip",
    );
  const grips: readonly ICling[] = clinging.map(
    ({ on, part }: IAutoMovieMotionCoupling.IContact): ICling => {
      const left: boolean = part === "leftHand";
      const onSecond: boolean = on.role === SECOND;
      const frame = (onSecond ? secondBody : firstBody)?.surfaces.regions[
        on.region
      ];
      return {
        role: on.role,
        onSecond,
        surface: frame === undefined
          ? undefined
          : {
              index: AutoMovieEngineBoneIndex[frame.bone],
              read: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
                frame,
              ),
            },
        left,
        palm: prepareHumanHandGoal(body, left ? "left" : "right", {
          shape: "flat",
          bend: row.straddles === true ? "raised" : "hang",
        }),
      };
    },
  );
  const keyed: IAutoMovieMotionHumanPosture = {
    ...keyPose,
    joints: grips.reduce(
      (
        joints: IAutoMovieMotionHumanPosture["joints"],
        { left }: ICling,
      ): IAutoMovieMotionHumanPosture["joints"] => ({
        ...joints,
        ...HumanHandShape(left ? "left" : "right", "flat"),
      }),
      keyPose.joints,
    ),
  };
  const keyTurn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    key.rotation,
    AutoMovieEngineQuaternion.inverse(humanPostureHeading(keyed)),
  );
  const index: number = AutoMovieEngineBoneIndex[anchor];
  const carriedBySecond: boolean = carrier === SECOND;
  return (
    bearer: IAutoMovieMotionHumanCarriedCouplingPose.IBearer,
    second?: IAutoMovieMotionHumanCarriedCouplingPose.IBearer,
  ): IAutoMovieMotionHumanPosture => {
    const anchored: IAutoMovieResolvedBone | undefined = given(
      carriedBySecond ? second : bearer,
      carrier,
    ).bones[index];
    if (anchored === undefined)
      throw createHumanMotionAbort({
        structural: true,
        kind: "participant",
        axis: "partner",
        value: anchor,
        reason: `the bearer's rig has no ${anchor} to carry the borne body by`,
        fix: "carry on a body of the canonical humanoid rig",
      });

    // The borne root frame: the anchor's displayed frame composed with the
    // key frame.
    const root: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      anchored.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        anchored.worldRotation,
        key.position,
      ),
    );
    const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(anchored.worldRotation, keyTurn),
    );
    const placed: IAutoMovieMotionHumanPosture = {
      ...keyed,
      root,
      joints: { ...keyed.joints },
    };
    const limbs: IAutoMovieMotionHumanPosture["limbs"] = {};
    if (grips.length !== 0) {
      const back: IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.inverse(turn);
      for (const { role, onSecond, surface, left, palm } of grips) {
        const holder: IAutoMovieMotionHumanCarriedCouplingPose.IBearer = given(
          onSecond ? second : bearer,
          role,
        );
        const { index, read } = surface!;
        const at: IAutoMovieMotionHumanCarriedCouplingPose.IHold =
          read(holder.bones[index]!);
        const goal: IAutoMovieHumanLimbGoal = palm(placed, {
          point: AutoMovieEngineVector3.add(
            root,
            AutoMovieEngineQuaternion.rotateVector(
              back,
              AutoMovieEngineVector3.subtract(at.point, root),
            ),
          ),
          normal: AutoMovieEngineQuaternion.rotateVector(back, at.normal),
        });
        if (left) limbs.leftArm = goal;
        else limbs.rightArm = goal;
      }
    }
    return { ...placed, limbs, rotation: { about: root, turn } };
  };
}
