import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanFrame,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { translatedGrip } from "./translatedGrip";

/**
 * Lay a prop's release at a wrist landmark, retaining its held attitude.
 */
export function custodyWristRelease(
  context: IAutoMovieMotionHumanActionContext,
  prop: (IAutoMovieMotionHumanCustody.IWristRelease)["prop"], side: (IAutoMovieMotionHumanCustody.IWristRelease)["side"], landmark: (IAutoMovieMotionHumanCustody.IWristRelease)["landmark"], point: (IAutoMovieMotionHumanCustody.IWristRelease)["point"], time: (IAutoMovieMotionHumanCustody.IWristRelease)["time"],
): IAutoMovieResult<IAutoMovieMotionHumanCustody.IWristReleaseFrame, IAutoMovieMotionError, null> {
  const shoulder: AutoMovieHumanoidBone = `${side}UpperArm`;
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  const local: IAutoMovieVector3 = AutoMovieMotionHumanFrame.armOffset(
    context,
    side,
    landmark,
  );
  const posture: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> | undefined =
    time === undefined ? undefined : prepareHumanBeneathObservation(context)(time);
  if (posture?.success === false) return posture;
  const held: ReturnType<IHumanFrameReader["at"]> = prepareHumanFrame(context, {
    type: "held",
    prop,
  })(posture === undefined ? undefined : (): typeof posture.value => posture.value).at(time ?? 0);
  if (!held.success) return withContactWarnings(held, posture);
  const warnings: IAutoMovieMotionError[] = [...(posture?.warnings ?? []), ...(held.warnings ?? [])];
  let release: IAutoMovieRigidTransform;
  let forward: IAutoMovieVector3;
  if (time === undefined) {
    const bones: IAutoMovieResolvedBones = context.body.poseResolution
      .prepareBones([shoulder, hand])
      .map(context.entry.pose);
    const heading: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 1,
      z: 0,
    })(context.entry.posture.yaw);
    const wrist: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      bones[AutoMovieEngineBoneIndex[shoulder]]!.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(heading, local),
    );
    release = translatedGrip(
      held.value,
      bones[AutoMovieEngineBoneIndex[hand]]!.worldPosition,
      wrist,
    );
    forward = AutoMovieEngineQuaternion.rotateVector(heading, { x: 0, y: 0, z: 1 });
  } else {
    const shown: typeof context.entry.posture = posture!.value;
    const shoulderFrame: ReturnType<IHumanFrameReader["at"]> = prepareHumanFrame(context, {
      type: "link",
      link: shoulder,
    })((): typeof shown => shown).at(time);
    if (!shoulderFrame.success) return withContactWarnings(shoulderFrame, posture, held);
    const handFrame: ReturnType<IHumanFrameReader["at"]> = prepareHumanFrame(context, {
      type: "link",
      link: hand,
    })((): typeof shown => shown).at(time);
    if (!handFrame.success) return withContactWarnings(handFrame, posture, held, shoulderFrame);
    warnings.push(...(shoulderFrame.warnings ?? []), ...(handFrame.warnings ?? []));
    const floor: IAutoMovieMotionHumanFrame.IFloor = AutoMovieMotionHumanFrame.floor(
      shoulderFrame.value.position,
      context.entry.posture.yaw,
    );
    release = translatedGrip(held.value, handFrame.value.position, floor.point(local));
    forward = floor.forward;
  }
  return {
    success: true,
    ...(warnings.length === 0 ? {} : { warnings }),
    value: {
    release,
    centre: AutoMovieEngineRigidTransform.preparePoint(release)(point),
    forward,
    },
  };
}
