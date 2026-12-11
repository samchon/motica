import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "./prepareInfluenceKeyWeight";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import { prepareHumanJointChange } from "../prepared-tracks/prepareHumanJointChange";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanTrunkPoseSpinal } from "../trunk-pose/IHumanTrunkPoseSpinal";
import { prepareHumanTrunkPoseTwist } from "../trunk-pose/prepareHumanTrunkPoseTwist";
import { prepareHumanTrunkPoseTwistRoom } from "../trunk-pose/prepareHumanTrunkPoseTwistRoom";
import type { IAuthoredHumanTrunkDirection } from "./IAuthoredHumanTrunkDirection";
import { influenceKeyTimes } from "./influenceKeyTimes";
import { prepareAuthoredHumanTrunkDirection } from "./prepareAuthoredHumanTrunkDirection";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Turns the trunk about the vertical by a yaw, or toward a target.
 *
 * @returns The fitted turn, or a parameter finding on `by.degrees` or
 *   `by.target` when the lumbar and thoracic joints cannot take the yaw from
 *   the posture at the window's opening, with `feasible` the yaw they take on
 *   that side (fix: turn less, or turn the feet with a step first).
 */
export function prepareAuthoredHumanTrunkTurn<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrunk.ITurn<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const timed: ReturnType<typeof readHumanValidation<IAutoMovieMotionInfluence>> =
    readHumanValidation(context, (): IAutoMovieMotionInfluence => props.phases.influence(props));
  if (!timed.success) return timed;
  const influence: IAutoMovieMotionInfluence = timed.value;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const righting: boolean = props.righting ?? false;
  const postureAt: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const initial: ReturnType<typeof postureAt> = postureAt(influence.start);
  if (!initial.success) return withContactWarnings(initial, timed);
  const opening: IAutoMovieMotionHumanPosture = initial.value;
  const oriented: ReturnType<typeof prepareAuthoredHumanTrunkDirection> =
    prepareAuthoredHumanTrunkDirection(
      context, props.by.type === "yaw" ? undefined : props.by, opening, influence.start,
    );
  if (!oriented.success) return withContactWarnings(oriented, timed, initial);
  const direction: IAuthoredHumanTrunkDirection = oriented.value;
  // The turn's split between the lumbar and the thoracic spine.
  const lumbar: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, {
      key: "trunk.twist.lumbar",
    });
  const thoracic: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, {
      key: "trunk.twist.thoracic",
    });
  const weights: IHumanTrunkPoseSpinal = {
    lumbar: lumbar.value,
    thoracic: thoracic.value,
    cervical: 0,
  };
  const degrees: number | undefined =
    props.by.type === "yaw" ? props.by.degrees : undefined;
  const yaw: IAuthoredHumanTrunkDirection["azimuth"] =
    degrees === undefined
      ? direction.azimuth
      : (): ReturnType<IAuthoredHumanTrunkDirection["azimuth"]> => ({ success: true, value: degrees });
  const first: ReturnType<typeof yaw> = yaw(opening, influence.start);
  if (!first.success) return withContactWarnings(first, timed, initial, oriented);
  const initialYaw: number = first.value;
  const warnings: IAutoMovieMotionError[] = [
    ...(timed.warnings ?? []),
    ...(initial.warnings ?? []),
    ...(oriented.warnings ?? []),
    ...(first.warnings ?? []),
  ];
  const asked: number = initialYaw * influence.peak;
  const room: number = prepareHumanTrunkPoseTwistRoom(body, weights)(
    opening,
    Math.sign(asked),
  );
  if (Math.abs(asked) > room)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: props.by.type === "yaw" ? "by.degrees" : "by.target",
      value: asked,
      feasible: {
        kind: "range",
        minimum: asked < 0 ? -room : 0,
        maximum: asked < 0 ? 0 : room,
        unit: "degrees",
      },
      reason: `the lumbar and thoracic joints turn ${room.toFixed(1)} degrees that way from where they stand, short of the ${Math.abs(asked).toFixed(1)} asked`,
      fix: "turn less, or turn the feet with a step first",
    }, context.offset + influence.start), { warnings });
  const twist: ReturnType<typeof prepareHumanTrunkPoseTwist> =
    prepareHumanTrunkPoseTwist(body, weights, righting);
  const weight: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  const keys: IHumanChangeKey[] = [];
  for (const key of influenceKeyTimes(influence, direction.live)) {
    const sample: ReturnType<typeof postureAt> = key.time === influence.start
      ? { success: true, value: opening }
      : postureAt(key.time);
    if (!sample.success) return withContactWarnings(sample, { warnings });
    warnings.push(...(sample.warnings ?? []));
    const beneath: IAutoMovieMotionHumanPosture = sample.value;
    const angle: ReturnType<typeof yaw> = key.time === influence.start
      ? { success: true, value: initialYaw }
      : yaw(beneath, key.time);
    if (!angle.success) return withContactWarnings(angle, { warnings });
    warnings.push(...(angle.warnings ?? []));
    keys.push({
      ...key,
      beneath,
      changed: twist(beneath, angle.value * weight(key.time)),
    });
  }
  const bones: readonly AutoMovieHumanoidBone[] = righting
    ? ["spine", "chest", "neck", "head"]
    : ["spine", "chest"];
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: bones.flatMap(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedTrack[] =>
        prepareHumanJointChange(keys, bone, influence.start, influence.end),
    ),
    defaults: [lumbar.use, thoracic.use],
  });
  return withContactWarnings({ success: true, value }, { warnings });
}
