import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanWalkStation,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { SAMPLE as HUMAN_FORMATION_SAMPLE } from "../ensemble/human-formation/SAMPLE";
import { create as humanFormationPrepare } from "../ensemble/human-formation/create";
import type { IPrepared } from "../ensemble/human-formation/IPrepared";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import type { IResolvedWalkStation } from "./IResolvedWalkStation";
import { WALK_STATION_SPACING } from "./WALK_STATION_SPACING";
import { prepareWalkStationPoint } from "./prepareWalkStationPoint";
import { walkStationRests } from "./walkStationRests";

/**
 * A walk's context with a station resolved into its way: `to` the slot where
 * the frame comes to rest and `via` the slot's way from the action's start,
 * its corners kept `SPACING` apart. A context without a station is returned
 * as it is.
 * @param context The walk's context.
 * @returns The context the stepping plan reads.
 * When the station ends before the action starts, or a
 * guide frame's station names no end.
 */
export function walkStationResolve<
  P extends IAutoMovieMotionHumanWalkStation.IStationed,
>(
  context: IAutoMovieMotionHumanActionContext<P>,
): IAutoMovieResult<IResolvedWalkStation<P>, IAutoMovieMotionError, IResolvedWalkStation<P> | null> {
  const station: IAutoMovieMotionHumanFormation.IStation | undefined =
    context.params.station;
  if (station === undefined) return { success: true, value: { context } };
  const { offset: start }: IAutoMovieMotionHumanActionContext<P> = context;
  let guide: IAutoMovieMotionHumanPerformerReader;
  const prepared: ReturnType<typeof humanFormationPrepare> = humanFormationPrepare(
    station.formation,
    (_subject: string, t: number): IAutoMovieMotionHumanActionContext.IRoot => guide.root(t),
  );
  if (!prepared.success && (prepared.value === null || prepared.value.end === null || prepared.value.end <= start))
    return { ...prepared, value: null };
  const formation: IPrepared = prepared.value!;
  const errors: readonly IAutoMovieMotionError[] = prepared.success ? [] : prepared.errors;
  const rested: ReturnType<typeof walkStationRests> = walkStationRests(context, station, formation.end);
  if (!rested.success)
    return withContactWarnings({ ...rested, errors: [...errors, ...rested.errors] }, prepared);
  const end: number = prepared.success ? rested.value : Math.min(rested.value, formation.end!);
  const admitted: ReturnType<typeof prepareWalkStationPoint> =
    prepareWalkStationPoint(context, station, formation, end);
  if (!admitted.success)
    return withContactWarnings({ ...admitted, errors: [...errors, ...admitted.errors] }, prepared, rested);
  const point: (t: number) => IAutoMovieVector3 = admitted.value;
  // Only a valid, timed guide station reads its performer.
  const frame: IAutoMovieMotionHumanFormation.IFrame = station.formation.frame;
  const bound: ReturnType<typeof readHumanPerformerBinding> | undefined =
    frame.kind === "guide" ? readHumanPerformerBinding(context, frame.subject, 0) : undefined;
  if (bound !== undefined) {
    if (!bound.success) return withContactWarnings(bound, prepared, rested, admitted);
    guide = bound.value;
  }
  const route: IAutoMovieResult<IResolvedWalkStation<P>, IAutoMovieMotionError, null> =
    withContactWarnings(readHumanValidation(context, resolve), prepared, rested, admitted, bound);
  if (prepared.success) return route;
  return {
    ...route,
    success: false,
    errors: route.success ? prepared.errors : [...prepared.errors, ...route.errors],
  };

  function resolve(): IResolvedWalkStation<P> {
    // The slot's way at the formation's sampling, each point the member's dressed place there.
    const samples: IAutoMovieMotionHumanFormation.ISample[] = [];
    const count: number =
      end > start ? Math.ceil((end - start) / HUMAN_FORMATION_SAMPLE - 1e-9) : 0;
    for (let k: number = 0; k <= count; ++k) {
      const t: number =
        k === count ? Math.max(start, end) : start + k * HUMAN_FORMATION_SAMPLE;
      samples.push({ time: t, ...point(t) });
    }
    const last: IAutoMovieMotionHumanFormation.ISample =
      samples[samples.length - 1]!;
    const via: IAutoMovieVector3[] = [];
    let kept: IAutoMovieVector3 = context.entry.posture.root;
    for (const s of samples.slice(0, -1))
      if (
        Math.hypot(s.x - kept.x, s.z - kept.z) >= WALK_STATION_SPACING &&
        Math.hypot(last.x - s.x, last.z - s.z) >= WALK_STATION_SPACING
      ) {
        kept = { x: s.x, y: 0, z: s.z };
        via.push(kept);
      }
    return {
      station: { end, point },
      context: {
        ...context,
        params: {
          ...context.params,
          to: { x: last.x, y: 0, z: last.z },
          ...(via.length === 0 ? {} : { via }),
        },
      },
    };
  }
}
