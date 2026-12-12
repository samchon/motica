import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupportCarry,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { posture as humanSupportCarryPosture } from "./posture";
import { prepareOf as humanSupportCarryPrepareOf } from "./prepareOf";

/**
 * A plan made on a named prop carried by that prop's motion: a walk along a
 * wagon's bed planned on the bed as it stood at the walk's start, each foot
 * planted on the prop.
 * Parameter offset: The action's opening film second.
 * Parameter plan: The plan made in the world at the start.
 * Parameter reader: The prop the body stands or walks on.
 * Parameter opening: Its frame at the opening film second.
 * Returns: The carried plan with its plants on the prop. The prop frame does
 * not certify a stationary window in world coordinates.
 */
export function on(
  offset: number,
  plan: IAutoMovieMotionHumanActionPlan,
  reader: IAutoMovieMotionHumanPropReader,
  opening: IAutoMovieRigidTransform,
): IAutoMovieMotionHumanActionPlan {
  const support: IAutoMovieMotionHumanContactWindow.ISupport = {
    kind: "prop",
    subject: reader.prop.subject,
  };
  const carry: (t: number) => IAutoMovieMotionHumanSupportCarry.ICarry =
    humanSupportCarryPrepareOf(opening, (t: number): IAutoMovieRigidTransform => reader.frame(t));
  const { still: _still, legsStill: _legsStill, ...moving } = plan;
  function preparePosture(
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read {
    const read: IAutoMovieMotionHumanActionPlan.Read = channels === undefined
      ? plan.posture
      : (plan.preparePosture?.(channels) ?? plan.posture);
    return (
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
      evaluation?: IAutoMovieMotionHumanEvaluation,
    ): IAutoMovieMotionHumanPosture =>
      humanSupportCarryPosture(
        carry(offset + t),
        read(t, projection, evaluation),
      );
  }
  return {
    ...moving,
    contacts: plan.contacts.map(
      (
        c: IAutoMovieMotionHumanActionPlan["contacts"][number],
      ): IAutoMovieMotionHumanActionPlan["contacts"][number] =>
        c.kind === "plant" && c.support.kind === "ground"
          ? { ...c, support }
          : c,
    ),
    posture: preparePosture(),
    preparePosture,
  };
}
