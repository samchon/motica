import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { joinHumanParts } from "../part-composition/joinHumanParts";
import { measureHumanFlightFeetFirstImmersion } from "./measureHumanFlightFeetFirstImmersion";
import { prepareHumanFlightMeasuredLineup } from "./prepare-human-flight-dive-lineup/prepareHumanFlightMeasuredLineup";
import { prepareHumanFlightMeasuredImmersion } from "./prepare-human-flight-water-immersion/prepareHumanFlightMeasuredImmersion";

/** Bind both display stages to the same measured foot crossing and placed line-up. */
export function prepareHumanFlightFeetFirstImmersion(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IFeetFirstWaterEntry,
  resolveSupportHeight: () => IAutoMovieResult<number, IAutoMovieMotionError, null>,
): IAutoMovieResult<IAutoMovieMotionHumanFlight.IPreparedFeetFirstWaterEntry, IAutoMovieMotionError, null> {
  const { release } = props;
  const measured = measureHumanFlightFeetFirstImmersion(context, props, resolveSupportHeight);
  if (!measured.success) return measured;
  const { entry, takeoff, certifyLineup, highestGap, admitPatch } = measured.value;
  const rootFromHips: IAutoMovieVector3 =
    AutoMovieEngineVector3.subtract(entry.posture.root, entry.hips);
  const placeLineup: ReturnType<typeof prepareHumanFlightMeasuredLineup> =
    prepareHumanFlightMeasuredLineup(
      context.body,
      {
        offset: context.offset,
        release,
        takeoff,
        shape: entry.posture,
        hipsAt: entry.hipsAt,
        entryTime: entry.time,
        finalOffset: rootFromHips,
      },
      certifyLineup,
    );

  return { ...measured, value: { entry, prepareImmersion } };

  function prepareImmersion<Instant extends string>(
    props: IAutoMovieMotionHumanFlight.IFeetFirstWaterImmersion<Instant>,
  ): ReturnType<IAutoMovieMotionHumanFlight.IPreparedFeetFirstWaterEntry["prepareImmersion"]> {
    const { phases, keys } = props;
    const start: number = phases.time(props.start);
    const stop: number = phases.time(props.stop);
    const startHips: IAutoMovieVector3 = entry.hipsAt(start);
    const dry = placeLineup(
      start,
      keys?.map(({ time, posture }) => ({ time: phases.time(time), posture })),
      startHips,
    );
    if (!dry.success) return dry;
    const wet = prepareHumanFlightMeasuredImmersion(
        release,
        entry,
        { start, stop, end: phases.end },
        { highestGap, startHips, rootFromHips, admitStop: admitPatch },
        context.offset,
      );
    if (!wet.success) return withContactWarnings({ ...wet, value: dry.value }, dry);
    const warnings = [...(dry.warnings ?? []), ...(wet.warnings ?? [])];
    return {
      success: true,
      value: joinHumanParts([dry.value, wet.value]),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
}
