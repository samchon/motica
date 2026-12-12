import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readMotionManner } from "../phase-clock/readMotionManner";
import type { IPreparedSwimPath } from "./IPreparedSwimPath";
import { admitSurfaceSwimWater } from "./admitSurfaceSwimWater";
import { BUTTERFLY_V50_SPEED } from "./butterfly/BUTTERFLY_V50_SPEED";
import { PERIOD as BUTTERFLY_PERIOD } from "./butterfly/PERIOD";
import { prepareSurfaceStroke } from "./prepareSurfaceStroke";
import { readSurfaceSwimPeriod } from "./readSurfaceSwimPeriod";
import { readSurfaceSwimStrokeLength } from "./readSurfaceSwimStrokeLength";

/**
 * Bind authored waypoints to the native straight crawl or butterfly stroke.
 *
 * Tempo scales the cycle clock and divides the speed by the same value. A
 * crawl covers the swimmer's stroke length a cycle, which skill sets and the
 * seed never moves, so its cycle count never depends on the seed.
 * Butterfly is admitted only at the measured V50 pace.
 */
export function prepareBaseSwimPath(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureSwim,
  path: readonly IAutoMovieVector3[],
): IAutoMovieResult<
  IPreparedSwimPath, IAutoMovieMotionError, Pick<IPreparedSwimPath, "motion"> | null
> {
  type IPathResult = ReturnType<typeof prepareBaseSwimPath>;
  const { body, entry }: typeof context = context;
  const { water: declaredWater, stroke } = props;
  const plane: ReturnType<typeof admitSurfaceSwimWater> = admitSurfaceSwimWater(declaredWater);
  if (!plane.success) return plane;
  const water: number = plane.value;
  const surface: boolean = stroke === "frontCrawl" || stroke === "butterfly";
  if (!surface || entry.base.kind !== "immersed")
    return refuseHumanMotion({
      kind: "base",
      performer: context.subject,
      axis: surface ? "base" : "path",
      value: surface ? entry.base.kind : stroke,
      reason: "the straight path requires an immersed crawl or butterfly stroke",
      fix: "start already immersed and use frontCrawl or butterfly",
    }, context.offset, entry.posture.root);
  const last: IAutoMovieVector3 | undefined = path.at(-1);
  if (last === undefined) return refuse(path, "the path has no destination");
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(body, ["hips"]);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(body, ["hips"]);
  const hips: IAutoMovieVector3 =
    bones(entry.pose)[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const distance: number = Math.hypot(last.x - hips.x, last.z - hips.z);
  const metresPerCycle: number = stroke === "butterfly"
    ? BUTTERFLY_V50_SPEED * BUTTERFLY_PERIOD
    : readSurfaceSwimStrokeLength(context).value;
  const cycles: number = Math.round(distance / metresPerCycle);
  if (
    !Number.isInteger(cycles) || cycles < 1 ||
    Math.abs(distance - cycles * metresPerCycle) > AutoMovieEngineFilmTolerance.SITE
  )
    return refuse(distance, "the terminal point must finish a whole number of stroke cycles");

  const styled: ReturnType<typeof readMotionManner> = readMotionManner(context, undefined);
  if (!styled.success) return styled;
  const tempo: number = styled.value.tempo;
  // The crawl's speed is its stroke length over this swimmer's cycle.
  const secondsPerMetre: number = stroke === "butterfly"
    ? tempo / BUTTERFLY_V50_SPEED
    : (readSurfaceSwimPeriod(context, true).value * tempo) / metresPerCycle;
  const planned: ReturnType<typeof prepareSurfaceStroke> = prepareSurfaceStroke({
    ...context,
    // The path starts at the displayed hips. Without a previous stroke, the
    // surface producer takes its horizontal origin from the entry posture.
    entry: {
      ...entry,
      posture: {
        ...entry.posture,
        root: { ...entry.posture.root, x: hips.x, z: hips.z },
      },
    },
    params: { kind: stroke, water, count: cycles },
  });
  const motion: IHumanPlan | null = planned.value;
  if (motion === null) return noHumanMotionValue(planned);
  const warnings: IAutoMovieMotionError[] = [...(styled.warnings ?? []), ...(planned.warnings ?? [])];
  const notices: Pick<IPathResult, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(at(motion, 0), hips),
  ) > AutoMovieEngineFilmTolerance.SITE)
    return outside(hips, "the displayed hips must enter at the stroke's surface depth");
  let preceding: number = 0;
  for (const [index, point] of path.entries()) {
    const time: number = Math.hypot(point.x - hips.x, point.z - hips.z) * secondsPerMetre;
    if (!planned.success && time > motion.end) break;
    if (
      preceding >= time ||
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(at(motion, Math.min(time, motion.end)), point),
      ) > AutoMovieEngineFilmTolerance.SITE
    )
      return outside(point, `waypoint ${index + 1} falls off the straight surface stroke`);
    preceding = time;
  }
  return planned.success
    ? { ...planned, value: { motion, measure: { cycles, duration: motion.end } }, ...notices }
    : { ...planned, value: { motion }, ...notices };

  function at(motion: IHumanPlan, time: number): IAutoMovieVector3 {
    return bones(
      resolve(motion.posture(time)).pose,
    )[AutoMovieEngineBoneIndex.hips]!
      .worldPosition;
  }
  function outside(value: unknown, reason: string): IPathResult {
    const failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> = refuse(value, reason);
    return {
      ...failure,
      errors: planned.success ? failure.errors : [...planned.errors, ...failure.errors],
      ...notices,
    };
  }

  function refuse(value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "parameter",
      performer: context.subject,
      axis: "path",
      value,
      reason,
      fix: "give forward waypoints at the surface stroke depth and end on a whole cycle",
    }, context.offset, entry.posture.root);
  }
}
