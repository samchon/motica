import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import type { HumanFittedKeyProbe } from "../HumanFittedKeyProbe";
import type { IPrepared as IStepOverPrepared } from "../../body-kinematics/step-over/IPrepared";
import type { ITrackSource as IStepOverTrackSource } from "../../body-kinematics/step-over/ITrackSource";
import { SIDES as PREPARE_STEP_OVER_SIDES } from "../../reference-frames/SIDES";
import type { IHumanLimbKey } from "../IHumanLimbKey";
import { placeHumanKeys } from "../placeHumanKeys";
import { prepareHumanJointTrack } from "../prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "../prepareHumanLimbTrackResult";
import { prepareHumanRootTrack } from "../prepareHumanRootTrack";
import type { ICachedPosture as IPrepareStepOverCachedPosture } from "./ICachedPosture";
import type { IFitError as IPrepareStepOverFitError } from "./IFitError";
import type { IKey as IPrepareStepOverKey } from "./IKey";
import type { ITrackFit as IPrepareStepOverTrackFit } from "./ITrackFit";
import { JOINTS as PREPARE_STEP_OVER_JOINTS } from "./JOINTS";
import { angles as prepareStepOverAngles } from "./angles";
import { goal as prepareStepOverGoal } from "./goal";
import { keyPostures as prepareStepOverKeyPostures } from "./keyPostures";
import { positionError as prepareStepOverPositionError } from "./positionError";
import { prepareFootRead } from "./prepareFootRead";
import { prepareVector as prepareStepOverPrepareVector } from "./prepareVector";
import { rotationKeys as prepareStepOverRotationKeys } from "./rotationKeys";
import { vectorKeys as prepareStepOverVectorKeys } from "./vectorKeys";

/**
 * Fit the prepared sole trajectories before playback. The fitted curves
 * are checked in world ankle position and attitude and in the rig origin and
 * toe angles, with event and contact knots fixed (AutoKnots, see placeHumanKeys).
 */
export function prepareTracks(
  context: IAutoMovieMotionHumanActionContext,
  plan: IStepOverPrepared,
  required: readonly number[],
): IAutoMovieResult<
  { end: number; tracks: IAutoMovieMotionHumanPreparedTrack[] },
  IAutoMovieMotionError,
  { end: number; tracks: IAutoMovieMotionHumanPreparedTrack[] } | null
> {
  // A clearance retry changes only part of one swing. Reuse every
  // pose at a second whose prepared height and toe curve have not changed.
  const source: IStepOverTrackSource = plan.prepareTrackSource();
  const postures: Map<number, IPrepareStepOverCachedPosture> = new Map();
  function read(time: number): IAutoMovieMotionHumanPosture {
    const revision: number = source.revision(time);
    const previous: IPrepareStepOverCachedPosture | undefined = postures.get(
      time,
    );
    if (previous !== undefined && previous.revision === revision)
      return previous.posture;
    const posture: IAutoMovieMotionHumanPosture = source.read(time);
    if (source.miss === undefined) postures.set(time, { revision, posture });
    return posture;
  }
  let lastFit: IPrepareStepOverTrackFit | undefined;
  let latest: ((t: number, terms?: IPrepareStepOverFitError[]) => number) | undefined;
  let anchors: readonly number[] = [...new Set(required)];
  let placed: ReturnType<typeof placeHumanKeys>;
  for (;;) {
    placed = placeHumanKeys({
        times: anchors,
        error: (times: readonly number[]) => {
          const complete: boolean = times.at(-1) === plan.end;
          if (complete) anchors = times;
          const keys: readonly IPrepareStepOverKey[] = prepareStepOverKeyPostures(read, times);
          if (source.miss !== undefined) return source.miss;
          const previous: IPrepareStepOverTrackFit | undefined = lastFit;
          const reusable: IPrepareStepOverTrackFit | undefined =
            previous !== undefined &&
            previous.times.length === times.length &&
            times.every((time, i) => time === previous.times[i])
              ? previous
              : undefined;
          // On the same grid, a local clearance change leaves the pelvis and
          // the opposite foot. Their prepared readers already fit these keys.
          const root: (t: number) => IAutoMovieVector3 =
            reusable?.root ?? prepareStepOverPrepareVector(keys, (posture) => posture.root);
          const left: ReturnType<typeof prepareFootRead> =
            reusable !== undefined && source.changed !== "left"
              ? reusable.left
              : prepareFootRead(keys, "left");
          const right: ReturnType<typeof prepareFootRead> =
            reusable !== undefined && source.changed !== "right"
              ? reusable.right
              : prepareFootRead(keys, "right");
          const measure: NonNullable<typeof latest> = (t, terms): number => {
            const posture: IAutoMovieMotionHumanPosture = read(t);
            const pelvis: number = prepareStepOverPositionError(root(t), posture.root);
            terms?.push({ part: "pelvis position", ratio: pelvis });
            return Math.max(pelvis, left(t, posture, terms), right(t, posture, terms));
          };
          if (complete) {
            lastFit = { times: [...times], root, left, right };
            latest = measure;
          }
          return (time: number): ReturnType<HumanFittedKeyProbe<number>> => {
            const error: number = measure(time);
            return source.miss ?? error;
          };
        },
      });
    if (source.miss !== undefined) {
      if (source.refine()) continue;
      return source.miss;
    }
    if (placed.success) break;
    const error: IAutoMovieMotionError | undefined = placed.errors[0];
    if (error?.axis === "to" && typeof error.value === "number" && latest !== undefined) {
      const terms: IPrepareStepOverFitError[] = [];
      latest(error.value, terms);
      const worst: IPrepareStepOverFitError = terms.reduce(
        (a, b) => (b.ratio > a.ratio ? b : a),
      );
      const toeTimes: readonly number[] | undefined = worst.toeSide === undefined
        ? undefined
        : source.stabilizeToes(worst.toeSide);
      if (toeTimes !== undefined) {
        anchors = [...new Set([...required, ...toeTimes])].sort((a, b) => a - b);
        continue;
      }
      placed = {
        ...placed,
        errors: [{
          ...error,
          reason: `${error.reason} (${worst.part} at ${error.value.toFixed(6)} s${worst.detail ?? ""})`,
          location: { ...error.location, filmTime: context.offset + error.value },
        }, ...placed.errors.slice(1)],
      };
    }
    break;
  }
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const times: readonly number[] = placed.value!;
  const keys: readonly IPrepareStepOverKey[] = prepareStepOverKeyPostures(
    read,
    times,
  );
  const end: number = placed.success ? plan.end : times.at(-1)!;
  const window: { start: number; end: number } = { start: 0, end };
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(
      context.body,
      context.entry.pose,
    );
  const poses: readonly IAutoMoviePose[] = keys.map(
    ({ posture }): IAutoMoviePose => display({ ...posture, limbs: {} }),
  );
  const legs: IAutoMovieMotionHumanPreparedTrack[] = [];
  const warnings: IAutoMovieMotionError[] = [...(placed.warnings ?? [])];
  const errors: IAutoMovieMotionError[] = placed.success ? [] : [...placed.errors];
  for (const side of PREPARE_STEP_OVER_SIDES) {
    const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      ...window,
      body: context.body,
      limb: `${side}Leg`,
      command: "AutoMovieMotionHumanStep.over",
      ...(context.work === undefined ? {} : { work: context.work }),
      keys: keys.map(({ type, time, posture }: IPrepareStepOverKey, index: number): IHumanLimbKey => ({
        type, time, goal: prepareStepOverGoal(posture, side), pose: poses[index]!,
      })),
    });
    warnings.push(...(fitted.warnings ?? []));
    if (fitted.success) legs.push(fitted.value);
    else errors.push(...fitted.errors);
  }
  const notices: Pick<typeof placed, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (legs.length !== PREPARE_STEP_OVER_SIDES.length)
    return { success: false, value: null, errors, ...notices };
  const tracks: IAutoMovieMotionHumanPreparedTrack[] = [
    prepareHumanRootTrack({
      ...window,
      position: prepareStepOverVectorKeys(keys, (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 => posture.root),
      rotation: prepareStepOverRotationKeys(keys, humanPostureHeading),
    }),
  ];
  for (const bone of PREPARE_STEP_OVER_JOINTS)
    tracks.push(prepareHumanJointTrack({
      ...window, bone, blend: "replace",
      angles: prepareStepOverVectorKeys(keys, (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 => prepareStepOverAngles(posture, bone)),
    }));
  tracks.push(...legs);
  return { ...placed, ...notices, value: { end, tracks } };
}
