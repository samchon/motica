import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanThrowObjectParams,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDominance,
  AutoMovieMotionHumanFrame,
} from "../../authoring";
import type { IStyledSportBallThrow } from "./IStyledSportBallThrow";
import { DELIVERY } from "./prepare-styled-sport-ball-throw/DELIVERY";
import { prepareHeldThrow } from "./prepareHeldThrow";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHeldThrow } from "./IHeldThrow";

/** The prop's own origin, the point of it that passes the target. */
const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

/**
 * Throw what the hand holds at a screenplay target: the held delivery
 * (`prepareHeldThrow`) of the named prop, or of the one the throwing hand
 * holds, its origin passing through the target's place at the release second.
 */
export function prepareObjectThrow(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanThrowObjectParams>,
): ReturnType<typeof prepareHeldThrow> {
  const p: IAutoMovieMotionHumanThrowObjectParams = context.params;
  const style: NonNullable<IAutoMovieMotionHumanThrowObjectParams["style"]> =
    p.style ?? "overarm";
  if (!isPlanted(style))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "style",
      value: style,
      feasible: { kind: "alternatives", values: Object.keys(DELIVERY) },
      reason: `the ${style} delivery has no release landmark, angle and clock to throw from (#4955)`,
      fix: "throw overarm, underarm or as a toss",
    });
  if (p.implement !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "implement",
      value: p.implement.prop,
      reason: "a throw from an implement's working point is not composed yet (#4955)",
      fix: "throw from the hand",
    });
  if (p.attitude !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "attitude",
      value: p.attitude,
      reason: "a thrown prop keeps its release rotation; a set attitude in flight is not composed yet (#4955)",
      fix: "omit the attitude",
    });
  // The hand that holds the named prop, or the named hand; with neither, the
  // dominant hand and what it holds.
  const held: ReturnType<typeof admitHumanEntryHeld> | undefined =
    p.prop === undefined
      ? undefined
      : admitHumanEntryHeld(context, {
          prop: p.prop,
          ...(p.hand === undefined ? {} : { side: p.hand }),
          axis: "prop",
        });
  if (held?.success === false) return held;
  const side: AutoMovieHumanSide = held?.value ?? AutoMovieMotionHumanDominance.hand(context, p.hand);
  const prop: string | undefined = p.prop ?? context.entry.holds[side];
  if (prop === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: side,
      reason: `the ${side} hand holds nothing to throw`,
      fix: "take the prop up in the throwing hand first, or name the hand that holds it",
    });
  const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> = AutoMovieMotionHumanFrame.of(
    context,
    { target: p.target, facing: "entry" },
  );
  if (!target.success) return withContactWarnings(target, held);
  const at: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: target.value });
  return withContactWarnings(prepareHeldThrow(context, {
    side,
    prop,
    point: ORIGIN,
    style,
    ...(p.angle === undefined ? {} : { elevation: p.angle }),
    target(t: number): ReturnType<IHeldThrow["target"]> {
      const frame: ReturnType<typeof at> = at(t);
      return frame.success ? { ...frame, value: frame.value.position } : frame;
    },
  }), held, target);
}

/** Whether a style is one of the planted deliveries with a release row. */
function isPlanted(
  style: NonNullable<IAutoMovieMotionHumanThrowObjectParams["style"]>,
): style is IStyledSportBallThrow["style"] {
  return Object.prototype.hasOwnProperty.call(DELIVERY, style);
}
