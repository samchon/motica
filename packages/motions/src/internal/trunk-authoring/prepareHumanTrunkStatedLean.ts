import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "./prepareInfluenceKeyWeight";

import { prepareReadHumanStance } from "../foot-support/prepareReadHumanStance";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import type { IAuthoredHumanTrunkDirection } from "./IAuthoredHumanTrunkDirection";
import type { IAuthoredHumanTrunkLean } from "./IAuthoredHumanTrunkLean";
import { admitHumanTrunkLean } from "./admitHumanTrunkLean";
import { influenceKeyTimes } from "./influenceKeyTimes";
import { prepareAuthoredHumanTrunkDirection } from "./prepareAuthoredHumanTrunkDirection";
import { prepareHumanTrunkAnkleMidpoint } from "./prepareHumanTrunkAnkleMidpoint";
import { prepareHumanTrunkLeanedPose } from "./prepareHumanTrunkLeanedPose";

/**
 * A stated lean's primitive: the direction and angle shared as the share says,
 * then the hips' travel and the root lowered onto the planted legs.
 */
export function prepareHumanTrunkStatedLean(
  context: IAutoMovieMotionHumanActionContext,
  props: IAuthoredHumanTrunkLean,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedTrack[], IAutoMovieMotionError, null> {
  const influence: IAutoMovieMotionInfluence = props.influence;
  const stance: (t: number) => IAutoMovieMotionHumanPosture =
    prepareReadHumanStance(context);
  const opening: IAutoMovieMotionHumanPosture = stance(influence.start);
  const oriented: ReturnType<typeof readHumanValidation<IAuthoredHumanTrunkDirection>> =
    readHumanValidation(context, (): IAuthoredHumanTrunkDirection => prepareAuthoredHumanTrunkDirection(
      context,
      props.toward.type === "target" ? props.toward : undefined,
      opening,
      influence.start,
      props.toward.type === "heading" ? props.toward.azimuth : 0,
    ), influence.start);
  if (!oriented.success) return oriented;
  const direction: IAuthoredHumanTrunkDirection = oriented.value;
  const admission: ReturnType<typeof admitHumanTrunkLean> = admitHumanTrunkLean(
    context.body,
    opening,
    props,
    direction.azimuth(opening, influence.start),
    context.offset + influence.start,
  );
  if (!admission.success) return admission;
  // A tip about the ankles turns about the feet where the posture at the
  // window's opening plants them, so a lean after a step tips about the feet
  // that step left.
  const leaned: (
    posture: IAutoMovieMotionHumanPosture,
    azimuth: number,
    weight: number,
  ) => IAutoMovieMotionHumanPosture = prepareHumanTrunkLeanedPose(
    context,
    props,
    prepareHumanTrunkAnkleMidpoint(context)(opening),
  );
  const weight: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  const keys: IHumanChangeKey[] = [];
  for (const key of influenceKeyTimes(influence, direction.live)) {
    const beneath: IAutoMovieMotionHumanPosture = key.time === influence.start ? opening : stance(key.time);
    const angle: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(
      context,
      (): number => direction.azimuth(beneath, key.time),
      key.time,
    );
    if (!angle.success) return angle;
    keys.push({
      ...key,
      beneath,
      changed: leaned(beneath, (angle.value * Math.PI) / 180, weight(key.time)),
    });
  }
  const value: IAutoMovieMotionHumanPreparedTrack[] = prepareHumanChange(
    context, keys, influence.start, influence.end,
  );
  return { success: true, value };
}
