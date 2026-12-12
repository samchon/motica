import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { preparePoseBones } from "../../internal/body-kinematics/preparePoseBones";
import { readHumanBone } from "../../internal/body-kinematics/readHumanBone";
import { frameBones as humanHandFrameBones } from "../hand-placement/human-hand/frameBones";
import { prepareFrame as humanHandPrepareFrame } from "../hand-placement/human-hand/prepareFrame";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";

/**
 * Read the prop a hand holds at an action's entry.
 * Parameter context: The action's context.
 * Parameter side: The holding hand.
 * Parameter prop: The prop's subject id.
 * Returns: The prop in the hand's grip frame.
 * An `affordance` refusal when that hand does not hold
 * that prop at the entry, naming what it holds; a `participant` refusal on
 * `side` when the body has no bone for that hand, naming the hands it has.
 */
export function motionHumanHeld(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "entry" | "prop">,
  side: AutoMovieHumanSide,
  prop: string,
): IAutoMovieMotionHumanHeld.IHeld {
  return requireHumanValidation(readMotionHumanHeld(context, side, prop));
}

/** Read the grip frame from the entered hand, with its custody and body findings. */
export function readMotionHumanHeld(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "entry" | "prop"> &
    Partial<Pick<IAutoMovieMotionHumanActionContext, "subject" | "handover">>,
  side: AutoMovieHumanSide,
  prop: string,
): IAutoMovieResult<IAutoMovieMotionHumanHeld.IHeld, IAutoMovieMotionError, null> {
  const left: boolean = side === "left";
  const hand: "leftHand" | "rightHand" = left ? "leftHand" : "rightHand";
  const held: string | undefined = left
    ? context.entry.holds.left
    : context.entry.holds.right;
  if (held !== prop)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: prop,
      feasible: {
        kind: "alternatives",
        values: held === undefined ? [] : [held],
      },
      reason: `the ${side} hand ${held === undefined ? "holds nothing" : `holds ${held}`}, not ${prop}`,
      fix: `pick ${prop} up with the ${side} hand first, or perform the action with the hand that holds it`,
    }, context.entry.time);
  // A body without that hand's bone has no frame to hold anything in.
  function handless(): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "participant",
      axis: "side",
      value: side,
      feasible: {
        kind: "alternatives",
        values: (["left", "right"] as const).filter(
          (other: AutoMovieHumanSide): boolean =>
            readHumanBone(
              context.body,
              other === "left" ? "leftHand" : "rightHand",
            ) !== undefined,
        ),
      },
      reason: `the body has no ${hand} bone to hold ${prop} in`,
      fix: "perform the action with a hand the body has, or with a body whose skeleton has that hand",
    }, context.entry.time);
  }
  if (readHumanBone(context.body, hand) === undefined) return handless();
  const at: Parameters<typeof readHumanValidation>[0] = {
    offset: context.entry.time,
    subject: context.subject ?? "",
    ...(context.handover === undefined ? {} : { handover: context.handover }),
  };
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding({
    prop: (name: string): IAutoMovieMotionHumanPropReader => context.prop(name),
    offset: context.entry.time,
  }, prop);
  if (!binding.success) return binding;
  const read: IAutoMovieMotionHumanPropReader = binding.value;
  const frame: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> = readHumanValidation(at, (): IAutoMovieRigidTransform => read.frame(context.entry.time));
  if (!frame.success) return frame;
  const world: IAutoMovieRigidTransform = frame.value;
  const bones: IAutoMovieResolvedBones = preparePoseBones(
    context.body,
    humanHandFrameBones(context.body, side, "grip"),
  )(context.entry.pose);
  const rotation: IAutoMovieQuaternion | undefined =
    bones[AutoMovieEngineBoneIndex[hand]]?.worldRotation;
  if (rotation === undefined) return handless();
  const inverse: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.inverse(rotation);
  const { site, grip, axialRoll } = context.entry.holdSites?.[side] ?? {};
  const value: IAutoMovieMotionHumanHeld.IHeld = {
    prop,
    side,
    ...(site === undefined ? {} : { site }),
    ...(grip === undefined ? {} : { grip }),
    ...(axialRoll === undefined ? {} : { axialRoll }),
    frame: {
      position: AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.subtract(
          world.position,
          humanHandPrepareFrame(context.body, side, "grip")(bones).point,
        ),
      ),
      rotation: AutoMovieEngineQuaternion.normalize(
        AutoMovieEngineQuaternion.multiply(inverse, world.rotation),
      ),
    },
    affordances: read.prop.affordances ?? [],
  };
  return { success: true, value };
}
