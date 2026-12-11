import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionHumanTrunkKnee,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import { prepareHumanTrunkStanceKeys } from "../trunk-authoring/prepareHumanTrunkStanceKeys";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import type { IInfluenceKeyTime } from "../trunk-authoring/IInfluenceKeyTime";
import { influenceKeyTimes } from "../trunk-authoring/influenceKeyTimes";
import { prepareHumanTrunkHeldPlants } from "../trunk-authoring/prepareHumanTrunkHeldPlants";
import { prepareHumanTrunkLedInfluence } from "../trunk-authoring/prepareHumanTrunkLedInfluence";
import type { IHumanTrunkPoseKneeAngles } from "../trunk-pose/IHumanTrunkPoseKneeAngles";
import { humanTrunkPoseKneeInclineReach } from "../trunk-pose/humanTrunkPoseKneeInclineReach";
import { prepareHumanTrunkPoseCrouch } from "../trunk-pose/prepareHumanTrunkPoseCrouch";
import { prepareHumanTrunkPoseKneeAngles } from "../trunk-pose/prepareHumanTrunkPoseKneeAngles";
import { prepareHumanTrunkPoseKneeLegs } from "../trunk-pose/prepareHumanTrunkPoseKneeLegs";
import { admitHumanTrunkCrouchKnee } from "./admitHumanTrunkCrouchKnee";
import { prepareHumanTrunkCrouchBend } from "./prepareHumanTrunkCrouchBend";
import { prepareHumanTrunkCrouchLowering } from "./prepareHumanTrunkCrouchLowering";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Lower the hips into a crouch over planted legs.
 *
 * Squat depth follows Escamilla (2001). Ankle dorsiflexion follows Hyodo
 * et al. (2017), and descent joint order follows Zawadka et al. (2020).
 *
 * @returns The part or a finding of kind `parameter`: on `depth` or `pitch`
 *   when it is negative (fix: give 0 or more); on `depth.degrees` when a knee
 *   depth is not positive (fix: give the knee's flexion in positive degrees),
 *   or when its thigh leaves the hip's flexion range no room, with `feasible`
 *   the deepest knee flexion the heels allow (fix: crouch less deep, or raise
 *   the heels with `heels: "up"`); on `back` or `legs` given with a knee
 *   depth, which places the hips by the legs' geometry and plants both (fix:
 *   omit them, or give the depth in metres).
 */
export function prepareAuthoredHumanTrunkCrouch<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrunk.ICrouch<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const timed: ReturnType<typeof readHumanValidation<ReturnType<typeof prepareHumanTrunkLedInfluence>>> =
    readHumanValidation(context, (): ReturnType<typeof prepareHumanTrunkLedInfluence> =>
      prepareHumanTrunkLedInfluence(context, props, props.phases.influence(props)),
    );
  if (!timed.success) return timed;
  const { influence, variations }: ReturnType<typeof prepareHumanTrunkLedInfluence> = timed.value;
  const knee: IAutoMovieMotionHumanTrunkKnee | undefined =
    typeof props.depth === "number" ? undefined : props.depth;
  for (const [axis, value] of [
    ["depth", typeof props.depth === "number" ? props.depth : 0],
    ["pitch", props.pitch],
  ] as const)
    if (value < 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: null,
          unit: axis === "depth" ? "m" : "degrees",
        },
        reason: `a crouch's ${axis} of ${value} is negative`,
        fix: "give a depth and an inclination of 0 or more",
      }, context.offset + influence.start);
  if (knee !== undefined) {
    const admitted: ReturnType<typeof admitHumanTrunkCrouchKnee> =
      admitHumanTrunkCrouchKnee(props, knee, context.offset + influence.start);
    if (!admitted.success) return admitted;
  }
  const legs: readonly AutoMovieHumanSide[] = props.legs ?? ["left", "right"];
  // A knee depth's ankle, heel lift and joint timing are shared defaults,
  // read only for a knee depth.
  const lifted: IAutoMovieMotionHumanDefault.INumbered | undefined =
    knee?.heels === "up"
      ? AutoMovieMotionHumanDefaults.number(context, { key: "crouch.heel" })
      : undefined;
  const heel: number = lifted?.value ?? 0;
  const flexed: IAutoMovieMotionHumanDefault.INumbered | undefined =
    knee === undefined
      ? undefined
      : AutoMovieMotionHumanDefaults.number(context, { key: "crouch.ankle" });
  // The heel lift and the leg's angles of a knee depth, refused now: they
  // read the range table alone.
  const bent: ReturnType<ReturnType<typeof prepareHumanTrunkPoseKneeAngles>> | undefined =
    knee === undefined || flexed === undefined
      ? undefined
      : prepareHumanTrunkPoseKneeAngles(
          flexed.value,
          "depth.degrees",
        )(knee.degrees, heel, context.offset + influence.start + influence.rise);
  if (bent?.success === false) return bent;
  const angles: IHumanTrunkPoseKneeAngles | undefined = bent?.value;
  const anklePeak: IAutoMovieMotionHumanDefault.INumbered | undefined =
    knee === undefined
      ? undefined
      : AutoMovieMotionHumanDefaults.number(context, {
          key: "crouch.anklePeak",
        });
  const pelvisPeak: IAutoMovieMotionHumanDefault.INumbered | undefined =
    knee === undefined
      ? undefined
      : AutoMovieMotionHumanDefaults.number(context, {
          key: "crouch.pelvisPeak",
        });
  const peaks: { ankle: number; pelvis: number } | undefined =
    anklePeak === undefined || pelvisPeak === undefined
      ? undefined
      : { ankle: anklePeak.value, pelvis: pelvisPeak.value };
  const pitch: number =
    knee === undefined
      ? props.pitch
      : Math.min(props.pitch, humanTrunkPoseKneeInclineReach());
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> =
    prepareReadHumanStanceObservation(context);
  const initial: ReturnType<typeof stance> = stance(influence.start);
  if (!initial.success) return withContactWarnings(initial, timed, bent);
  const standing: IAutoMovieMotionHumanPosture = initial.value;
  const lowered: (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ) => IAutoMovieMotionHumanPosture =
    angles === undefined || peaks === undefined
      ? prepareHumanTrunkCrouchLowering(
          influence,
          prepareHumanTrunkPoseCrouch(
            {
              body: context.body,
              standing,
              depth: typeof props.depth === "number" ? props.depth : 0,
              pitch,
              back: props.back,
              legs,
            },
            null,
          ),
        )
      : prepareHumanTrunkCrouchBend(
          influence,
          peaks,
          pitch,
          prepareHumanTrunkPoseKneeLegs({
            body: context.body,
            yaw: standing.yaw,
            heel,
            dorsiflexion: angles.dorsiflexion,
            shankTilt: angles.shankTilt,
            thighTilt: angles.thighTilt,
            standing,
          }),
        );
  // The ankle and the pelvis peak early in the descent and leave their peak
  // late in the ascent, at keys of their own.
  const early: readonly IInfluenceKeyTime[] =
    peaks === undefined
      ? []
      : [peaks.ankle, peaks.pelvis].flatMap(
          (peak: number): IInfluenceKeyTime[] => [
            {
              type: "pass",
              time: influence.start + influence.rise * peak,
            },
            {
              type: "pass",
              time: influence.end - influence.fall * peak,
            },
          ],
        );
  const times: IInfluenceKeyTime[] = [...influenceKeyTimes(influence, false), ...early]
    .sort((a: IInfluenceKeyTime, b: IInfluenceKeyTime): number => a.time - b.time)
    .filter(
      (key: IInfluenceKeyTime, i: number, all: readonly IInfluenceKeyTime[]): boolean =>
        i === 0 || key.time > all[i - 1]!.time,
    );
  const keys: ReturnType<typeof prepareHumanTrunkStanceKeys> =
    prepareHumanTrunkStanceKeys(times, stance, influence.start, standing, lowered);
  if (!keys.success) return withContactWarnings(keys, timed, bent, initial);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: prepareHumanChange(context, keys.value, influence.start, influence.end).filter(
      (track: IAutoMovieMotionHumanPreparedTrack): boolean =>
        track.type !== "limb" ||
        legs.some((side: AutoMovieHumanSide): boolean => track.limb === `${side}Leg`),
    ),
    // A crouch holds its feet on the entered ground, a knee depth's lifted
    // heels rolling onto the balls.
    contacts: prepareHumanTrunkHeldPlants(context, {
      legs,
      influence,
      end: props.phases.end,
      rolls: heel > 0,
    }),
    defaults: [lifted, flexed, anklePeak, pelvisPeak].flatMap(
      (read: IAutoMovieMotionHumanDefault.INumbered | undefined) =>
        read === undefined ? [] : [read.use],
    ),
    variations,
  });
  return withContactWarnings({ success: true, value }, timed, bent, initial, keys);
}
