import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCoupled,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanMeeting } from "../../authoring/AutoMovieMotionHumanMeeting";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { SupportWalkInstant } from "./SupportWalkInstant";
import { prepareSupportWalk } from "./prepareSupportWalk";

/**
 * `AutoMovieMotionHumanSocial.supportingWalk`.
 *
 * @param context The helper's context, the helped person and the other helper.
 * @returns The prepared holds and walk.
 */
export function humanCoupledSupportingWalk(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCoupled.ISupportingWalk>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { of: helped, beside, side } = context.params;
  const near: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const support: ReturnType<typeof prepareSupportWalk> = prepareSupportWalk(
    context,
    side === "left" ? "helper" : "second",
    [
      { role: "helped", subject: helped },
      { role: side === "left" ? "second" : "helper", subject: beside },
    ],
    0,
  );
  if (!support.success && support.value === null) return { ...support, value: null };
  const { phases, walk }: NonNullable<typeof support.value> = support.value!;
  if (!support.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: { ...support, value: walk },
      parts: [],
    });
  const far: IAutoMovieMotionHumanMeeting.ILinkHold = {
    effector: { type: "hand", side, surface: "grip" },
    on: { type: "site", site: side === "left" ? "wristLeft" : "wristRight" },
    kind: "grip",
  };
  // The near arm about the waist: its palm on the helped person's back on this
  // helper's own side, so the two helpers' arms meet behind it uncrossed.
  const close: IAutoMovieMotionHumanMeeting.ILinkHold = {
    effector: { type: "hand", side: near },
    on: { type: "site", site: side === "left" ? "kidneyLeft" : "kidneyRight" },
    kind: "bear",
  };
  // Each hand's way to its region, arriving as the hold closes.
  const approach = (
    hand: AutoMovieHumanSide,
    hold: IAutoMovieMotionHumanMeeting.ILinkHold,
  ): IAutoMovieMotionHumanReach.IArm<SupportWalkInstant> => ({
    phases,
    side: hand,
    stages: [
      {
        type: "goal",
        goal: {
          effector: hold.effector,
          target: { ...hold.on, entity: helped },
          track: "live",
        },
        start: "walk",
      },
    ],
    beneath: walk,
    recourse: [],
  });
  const arms: Readonly<
    Record<AutoMovieHumanSide, IAutoMovieMotionHumanReach.IArm<SupportWalkInstant>>
  > =
    side === "left"
      ? { left: approach(side, far), right: approach(near, close) }
      : { left: approach(near, close), right: approach(side, far) };
  const reached: ReturnType<typeof AutoMovieMotionHumanReach.both> = AutoMovieMotionHumanReach.both(context, arms);
  const linked: ReturnType<typeof AutoMovieMotionHumanMeeting.link> | undefined = reached.success
    ? AutoMovieMotionHumanMeeting.link(
        AutoMovieMotionHumanAuthoring.over(context, [walk]),
        { phases, partner: helped, holds: [far, close], role: "lead", start: "walk" },
      )
    : undefined;
  const composed: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: walk,
    parts: linked === undefined ? [reached] : [reached, linked],
    interrupts: {},
  });
  return support.warnings === undefined
    ? composed
    : { ...composed, warnings: [...support.warnings, ...(composed.warnings ?? [])] };
}
