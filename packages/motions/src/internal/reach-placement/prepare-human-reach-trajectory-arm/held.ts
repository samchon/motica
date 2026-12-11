import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanEffectorWorn,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { wears } from "./wears";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A held or worn prop's point in the arm's hand frame at the entry: the
 * custody or wear offset composed with the point's frame on the prop, so the
 * hand moves by its inverse. A prop worn on the forearm (a strapped shield)
 * is carried through the hand as the entry's wrist holds it. Refused for a
 * prop the arm's hand does not hold, or the arm's hand or forearm does not
 * wear.
 */
export function held(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  effector:
    | IAutoMovieMotionHumanEffectorHeld
    | IAutoMovieMotionHumanEffectorWorn,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const { left, right } = context.entry.holds;
  if (
    effector.type === "held" &&
    (side === "left" ? left : right) !== effector.prop
  )
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "goal.effector.prop",
      value: effector.prop,
      reason: `the ${side} hand does not hold ${effector.prop} as the action begins, so its point cannot lead the reach`,
      fix: "take hold of the prop with this hand in an earlier action, or reach with the hand that holds it",
    }, context.offset);
  if (effector.type === "worn" && !wears(context, side, effector.prop))
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "goal.effector.prop",
      value: effector.prop,
      reason: `${effector.prop} is not worn on the ${side} hand or forearm, so its point cannot lead the ${side} arm's reach`,
      fix: "wear the prop on this arm in an earlier action, or reach with the arm that wears it",
    }, context.offset);
  // The hand as the entry displays it, the pose the prop's displayed frame
  // was carried on: the entry posture leaves out arms a custody displays.
  const bone: AutoMovieHumanoidBone =
    side === "left" ? "leftHand" : "rightHand";
  const shown: IAutoMovieResolvedBone = preparePoseBones(context.body, [bone])(
    context.entry.pose,
  )[AutoMovieEngineBoneIndex[bone]]!;
  const hand: IAutoMovieRigidTransform = {
    position: shown.worldPosition,
    rotation: shown.worldRotation,
  };
  const located: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, {
      target:
        effector.site === undefined
          ? { type: "root", entity: effector.prop }
          : { type: "site", entity: effector.prop, site: effector.site },
    })(0);
  if (!located.success) return located;
  const point: IAutoMovieRigidTransform = located.value;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    hand.rotation,
  );
  return { ...located, value: {
    position: AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(point.position, hand.position),
    ),
    rotation: AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(inverse, point.rotation),
    ),
  } };
}
