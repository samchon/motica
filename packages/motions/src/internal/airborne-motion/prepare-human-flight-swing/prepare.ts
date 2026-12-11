import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { prepareAssembleHumanPosture } from "../../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareStandPosture } from "../../locomotion/prepareStandPosture";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import type { ITrajectory as IRopeSwingTrajectoryTrajectory } from "../../rope/rope-swing-trajectory/ITrajectory";
import { ropeSwingTrajectory } from "../../rope/ropeSwingTrajectory";
import type { IHumanSwingFlight as IPrepareHumanFlightSwingHumanSwingFlight } from "./IHumanSwingFlight";
import type { IRelease as IPrepareHumanFlightSwingRelease } from "./IRelease";
import type { ISwingPrefix } from "./ISwingPrefix";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Time the forward half swing and ballistic release from AutoMovie
 * eb9a001caed3a263b994c92a27c0cd49d8ac988f,
 * packages/motions/src/rope/internal/ropeSwing.ts.
 */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IPendulum,
  start: number,
): IAutoMovieResult<IPrepareHumanFlightSwingHumanSwingFlight, IAutoMovieMotionError, ISwingPrefix | null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const entered: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(start);
  if (!entered.success) return entered;
  const entry: IAutoMovieMotionHumanPosture = entered.value;
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const readHips: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    "hips",
  ]);
  const hips: IAutoMovieVector3 = hipsOf(entry);
  const pivot: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.anchor })(start);
  if (!pivot.success) return withContactWarnings(pivot, entered);
  const arrival: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.landing })(start);
  if (!arrival.success) return withContactWarnings(arrival, entered, pivot);
  const anchor: IAutoMovieVector3 = pivot.value.position;
  const landing: IAutoMovieRigidTransform = arrival.value;
  const reach: number = Math.hypot(anchor.x - hips.x, anchor.z - hips.z);
  if (anchor.y <= hips.y || reach <= AutoMovieEngineFilmTolerance.REFINEMENT)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "anchor",
      value: anchor,
      reason: "the virtual pendulum starts below and to one side of its anchor",
      fix: "place the launch off the vertical through the anchor",
    }, context.offset + start, anchor), entered, pivot, arrival);
  const direction: IAutoMovieVector3 = {
    x: (anchor.x - hips.x) / reach,
    y: 0,
    z: (anchor.z - hips.z) / reach,
  };
  const trajectory: IRopeSwingTrajectoryTrajectory = ropeSwingTrajectory(
    anchor,
    direction,
    hips,
  );
  const yaw: number = AutoMovieEngineMath.degrees(
    Math.atan2(direction.x, direction.z),
  );
  const standing: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    landing.position,
    yaw,
  );
  const standingHips: IAutoMovieVector3 = hipsOf(standing);
  const stood: number = standingHips.y;
  const g: number = AutoMovieEngineGravity.STANDARD;
  const step: number = trajectory.half / 96;
  const speedBound: number = (Math.PI / 2) * Math.sqrt(
    g * AutoMovieEngineVector3.distance(anchor, hips),
  );
  const resolution: number = Math.min(
    step / 32,
    AutoMovieEngineFilmTolerance.REFINEMENT / (32 * speedBound),
  );
  let best: IPrepareHumanFlightSwingRelease | undefined;
  const samples: IPrepareHumanFlightSwingRelease[] = Array.from(
    { length: 97 },
    (_: unknown, i: number): IPrepareHumanFlightSwingRelease =>
      releaseAt(i * step),
  );
  for (let i: number = 1; i < samples.length - 1; ++i) {
    const sample: IPrepareHumanFlightSwingRelease = samples[i]!;
    if (sample.miss < (best?.miss ?? Infinity)) best = sample;
    if (
      sample.miss > samples[i - 1]!.miss ||
      sample.miss > samples[i + 1]!.miss ||
      sample.miss === Infinity
    ) continue;
    const minimum: ReturnType<typeof AutoMovieEngineMath.bracketedMinimum> =
      AutoMovieEngineMath.bracketedMinimum(
        (time: number): number => releaseAt(time).miss,
        samples[i - 1]!.time,
        samples[i + 1]!.time,
        resolution,
      );
    const refined: IPrepareHumanFlightSwingRelease = releaseAt(minimum.at);
    if (refined.miss < (best?.miss ?? Infinity)) best = refined;
  }
  if (best === undefined || best.miss > AutoMovieEngineFilmTolerance.SITE) {
    const refused = refuseHumanMotion({
      kind: "reach",
      axis: "landing",
      value: landing.position,
      reason: "no measured release lands within the site tolerance",
      fix: "place the landing on the forward swing's path",
    }, context.offset + start + (best?.time ?? trajectory.half), landing.position);
    return withContactWarnings({
      ...refused,
      value: { trajectory, entry, hips, anchor, direction, through: best?.time ?? trajectory.half },
    }, entered, pivot, arrival);
  }
  const touchdown: number = best.time + best.duration;
  // The source's landing absorption interval.
  return withContactWarnings({ success: true, value: {
    timing: { release: best.time, touchdown, duration: touchdown + 0.35 },
    trajectory,
    releasePosition: best.position,
    releaseVelocity: best.velocity,
    entry,
    hips,
    anchor,
    direction,
    landing,
    standing,
    standingHips,
  } }, entered, pivot, arrival);

  function hipsOf(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
    const bones: IAutoMovieResolvedBones = readHips(assemble(posture).pose);
    return bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  }

  function releaseAt(time: number): IPrepareHumanFlightSwingRelease {
    const p: IAutoMovieVector3 = trajectory.at(time);
    const v: IAutoMovieVector3 = trajectory.velocity(time);
    const height: number = p.y - stood;
    const discriminant: number = v.y ** 2 + 2 * g * height;
    const speed: number = Math.sqrt(Math.max(0, discriminant));
    const duration: number = height > 0 && v.y < 0
      ? (2 * height) / (speed - v.y)
      : (v.y + speed) / g;
    return {
      time,
      duration,
      position: p,
      velocity: v,
      miss: discriminant < 0 || duration <= 0
        ? Infinity
        : Math.hypot(
            p.x + v.x * duration - standingHips.x,
            p.z + v.z * duration - standingHips.z,
          ),
    };
  }
}
