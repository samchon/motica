import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "./prepareInfluenceKeyWeight";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import { prepareHumanTrunkStanceKeys } from "./prepareHumanTrunkStanceKeys";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import { prepareHumanTrunkPosePelvisRoom } from "../trunk-pose/prepareHumanTrunkPosePelvisRoom";
import { prepareHumanTrunkPoseTip } from "../trunk-pose/prepareHumanTrunkPoseTip";
import { influenceKeyTimes } from "./influenceKeyTimes";
import { prepareHumanTrunkLedInfluence } from "./prepareHumanTrunkLedInfluence";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Bows from the hips: the body above the hip joints pitches forward about
 * them, the hips move `back`, the legs keep their goals, and the head stays
 * on the trunk's line.
 *
 * @returns The fitted bow, or a parameter finding on `angle` when it is not
 *   positive (fix: give a positive pitch), or when it passes the hip flexion
 *   the planted legs leave at the bow's opening, including any lead, with
 *   `feasible` that flexion (fix: bow less, or stand the feet nearer under
 *   the hips).
 */
export function prepareAuthoredHumanTrunkBow<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrunk.IBow<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const timed: ReturnType<typeof readHumanValidation<ReturnType<typeof prepareHumanTrunkLedInfluence>>> =
    readHumanValidation(context, (): ReturnType<typeof prepareHumanTrunkLedInfluence> =>
      prepareHumanTrunkLedInfluence(context, props, props.phases.influence(props)),
    );
  if (!timed.success) return timed;
  const { influence, variations }: ReturnType<typeof prepareHumanTrunkLedInfluence> = timed.value;
  const filmTime: number = context.offset + influence.start;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  if (props.angle <= 0)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "angle",
      value: props.angle,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "degrees",
        open: "minimum",
      },
      reason: `a bow of ${props.angle} degrees is not positive`,
      fix: "give a positive pitch",
    }, filmTime), timed);
  const back: number = props.back ?? 0;
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> =
    prepareReadHumanStanceObservation(context);
  const initial: ReturnType<typeof stance> = stance(influence.start);
  if (!initial.success) return withContactWarnings(initial, timed);
  const opening: IAutoMovieMotionHumanPosture = initial.value;
  const room: number = prepareHumanTrunkPosePelvisRoom(body)(opening);
  if (props.angle * influence.peak > room)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "angle",
      value: props.angle,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: room / influence.peak,
        unit: "degrees",
        open: "minimum",
      },
      reason: `the planted legs leave the hips ${room.toFixed(1)} degrees of flexion, short of the ${(props.angle * influence.peak).toFixed(1)} asked`,
      fix: "bow less, or stand the feet nearer under the hips",
    }, filmTime), timed, initial);
  const tip: ReturnType<typeof prepareHumanTrunkPoseTip> =
    prepareHumanTrunkPoseTip(body);
  const weighted: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  const keys: ReturnType<typeof prepareHumanTrunkStanceKeys> =
    prepareHumanTrunkStanceKeys(
      influenceKeyTimes(influence, false),
      stance,
      influence.start,
      opening,
      (beneath: IAutoMovieMotionHumanPosture, t: number): IAutoMovieMotionHumanPosture => {
        const weight: number = weighted(t);
        return tip(beneath, props.angle * weight, back * weight);
      },
    );
  if (!keys.success) return withContactWarnings(keys, timed, initial);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: prepareHumanChange(context, keys.value, influence.start, influence.end),
    variations,
  });
  return withContactWarnings({ success: true, value }, timed, initial, keys);
}
