import {
  AutoMovieEngineFilmTolerance,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "./prepareInfluenceKeyWeight";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { placeHumanRoot } from "../body-placement/placeHumanRoot";
import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import { prepareHumanTrunkStanceKeys } from "./prepareHumanTrunkStanceKeys";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import { prepareHumanTrunkPoseBalanced } from "../trunk-pose/prepareHumanTrunkPoseBalanced";
import { influenceKeyTimes } from "./influenceKeyTimes";
import { prepareHumanTrunkLedInfluence } from "./prepareHumanTrunkLedInfluence";

/**
 * Moves the hips back along the facing under a limb held out ahead (a kick's
 * leg, a load at arm's length) and forward again as it returns, by the least
 * shift that puts the centre of mass of the posture at `time` over the feet
 * where they bear.
 *
 * @returns The part or a finding of kind `base` on `balance` when no place of
 *   the hips the search reaches brings the centre of mass inside the feet
 *   (fix: pitch the trunk less, hold the limbs nearer, or give the body a
 *   support or a step).
 */
export function prepareAuthoredHumanTrunkCounterbalance<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrunk.ICounterbalance<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const timed: ReturnType<typeof readHumanValidation<ReturnType<typeof prepareHumanTrunkLedInfluence>>> =
    readHumanValidation(context, (): ReturnType<typeof prepareHumanTrunkLedInfluence> =>
      prepareHumanTrunkLedInfluence(context, props, props.phases.influence(props)),
    );
  if (!timed.success) return timed;
  const { influence, variations }: ReturnType<typeof prepareHumanTrunkLedInfluence> = timed.value;
  const instant: ReturnType<typeof readHumanValidation<number>> =
    readHumanValidation(context, (): number => props.phases.time(props.time));
  if (!instant.success) return withContactWarnings(instant, timed);
  const time: number = instant.value;
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> =
    prepareReadHumanStanceObservation(context);
  const extended: ReturnType<typeof stance> = stance(time);
  if (!extended.success) return withContactWarnings(extended, timed, instant);
  const shifted: ReturnType<ReturnType<typeof prepareHumanTrunkPoseBalanced>> =
    prepareHumanTrunkPoseBalanced(context.body)(extended.value, context.offset + time);
  if (!shifted.success) return withContactWarnings(shifted, timed, instant, extended);
  const back: number = shifted.value;
  if (
    Math.abs(back * influence.peak) <= AutoMovieEngineFilmTolerance.REFINEMENT
  )
    return withContactWarnings({ ...shifted, value: prepareHumanPart({ variations }) }, timed, instant, extended);
  const weighted: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  const keys: ReturnType<typeof prepareHumanTrunkStanceKeys> =
    prepareHumanTrunkStanceKeys(
      influenceKeyTimes(influence, false),
      stance,
      time,
      extended.value,
      (beneath: IAutoMovieMotionHumanPosture, t: number): IAutoMovieMotionHumanPosture =>
        placeHumanRoot(beneath, {
          point: { x: 0, y: 0, z: -back * weighted(t) },
          yaw: 0,
        }),
    );
  if (!keys.success) return withContactWarnings(keys, timed, instant, extended, shifted);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: prepareHumanChange(context, keys.value, influence.start, influence.end),
    variations,
  });
  return withContactWarnings({ success: true, value }, timed, instant, extended, shifted, keys);
}
