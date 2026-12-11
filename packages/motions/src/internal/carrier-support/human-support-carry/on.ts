import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanSupportCarry,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { OnContext } from "./OnContext";
import { readSupportObservation } from "../readSupportObservation";
import { posture as humanSupportCarryPosture } from "./posture";
import { prepareOf as humanSupportCarryPrepareOf } from "./prepareOf";

/**
 * A plan made on a named prop carried by that prop's motion: a walk along a
 * wagon's bed planned on the bed as it stood at the walk's start, each foot
 * planted on the prop.
 * Parameter context: The action's context.
 * Parameter plan: The plan made in the world at the start.
 * Parameter prop: The prop the body stands or walks on.
 * Parameter site: Its named bearing frame, or the whole prop frame when omitted.
 * Returns: The carried plan with its plants on the prop. The prop frame does
 * not certify a stationary window in world coordinates.
 */
export function on(
  context: Pick<IAutoMovieMotionHumanActionContext, OnContext>,
  plan: IAutoMovieMotionHumanActionPlan,
  prop: string,
  site?: string,
): IAutoMovieMotionHumanActionPlan {
  const support: IAutoMovieMotionHumanContactWindow.ISupport = {
    kind: "prop",
    subject: prop,
    ...(site === undefined ? {} : { point: site }),
  };
  const reader: ReturnType<typeof context.prop> = context.prop(prop);
  const siteAt: ReturnType<NonNullable<typeof reader.prepareSite>> | undefined =
    site === undefined ? undefined : reader.prepareSite?.(site);
  function frame(t: number): IAutoMovieRigidTransform {
    return siteAt === undefined ? reader.frame(t) : readSupportObservation(context, siteAt(t)) ?? reader.frame(t);
  }
  const carry: (t: number) => IAutoMovieMotionHumanSupportCarry.ICarry =
    humanSupportCarryPrepareOf(frame(context.offset), frame);
  const { still: _still, legsStill: _legsStill, ...moving } = plan;
  function preparePosture(
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read {
    const read: IAutoMovieMotionHumanActionPlan.Read = channels === undefined
      ? plan.posture
      : (plan.preparePosture?.(channels) ?? plan.posture);
    return (t, projection, evaluation) =>
      humanSupportCarryPosture(
        carry(context.offset + t),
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
