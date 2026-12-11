import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "./prepareInfluenceKeyWeight";

import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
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
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> =
    prepareReadHumanStanceObservation(context);
  const initial: ReturnType<typeof stance> = stance(influence.start);
  if (!initial.success) return initial;
  const opening: IAutoMovieMotionHumanPosture = initial.value;
  const oriented: ReturnType<typeof prepareAuthoredHumanTrunkDirection> =
    prepareAuthoredHumanTrunkDirection(
      context,
      props.toward.type === "target" ? props.toward : undefined,
      opening,
      influence.start,
      props.toward.type === "heading" ? props.toward.azimuth : 0,
    );
  if (!oriented.success) return withContactWarnings(oriented, initial);
  const direction: IAuthoredHumanTrunkDirection = oriented.value;
  const first: ReturnType<typeof direction.azimuth> = direction.azimuth(opening, influence.start);
  if (!first.success) return withContactWarnings(first, initial, oriented);
  const admission: ReturnType<typeof admitHumanTrunkLean> = admitHumanTrunkLean(
    context.body,
    opening,
    props,
    first.value,
    context.offset + influence.start,
  );
  if (!admission.success) return withContactWarnings(admission, initial, oriented, first);
  const warnings: IAutoMovieMotionError[] = [
    ...(initial.warnings ?? []),
    ...(oriented.warnings ?? []),
    ...(first.warnings ?? []),
    ...(admission.warnings ?? []),
  ];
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
    const sample: ReturnType<typeof stance> = key.time === influence.start
      ? { success: true, value: opening }
      : stance(key.time);
    if (!sample.success) return withContactWarnings(sample, { warnings });
    warnings.push(...(sample.warnings ?? []));
    const beneath: IAutoMovieMotionHumanPosture = sample.value;
    const angle: ReturnType<typeof direction.azimuth> = key.time === influence.start
      ? { success: true, value: first.value }
      : direction.azimuth(beneath, key.time);
    if (!angle.success) return withContactWarnings(angle, { warnings });
    warnings.push(...(angle.warnings ?? []));
    keys.push({
      ...key,
      beneath,
      changed: leaned(beneath, (angle.value * Math.PI) / 180, weight(key.time)),
    });
  }
  const value: IAutoMovieMotionHumanPreparedTrack[] = prepareHumanChange(
    context, keys, influence.start, influence.end,
  );
  return withContactWarnings({ success: true, value }, { warnings });
}
