import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { FlightIncomingPoint } from "./FlightIncomingPoint";
import type { IFlightIncoming } from "./IFlightIncoming";
import { flightIncomingUnsupported } from "./flightIncomingUnsupported";

/** Resolve a displayed splice from the tracks active on its incoming side. */
export function prepareHumanFlightIncoming(
  context: IAutoMovieMotionHumanActionContext,
  time: number,
  displayed?: IAutoMovieMotionHumanPosture,
): IAutoMovieResult<IFlightIncoming, IAutoMovieMotionError, null> {
  let latest: number = 0;
  let active: boolean = false;
  let boundary: boolean = false;
  const opened: number = time + Number.EPSILON * Math.max(1, Math.abs(time));
  const beneath: IAutoMovieMotionHumanPreparedPart[] = (context.beneath ?? []).map(
    (part: IAutoMovieMotionHumanPreparedPart): IAutoMovieMotionHumanPreparedPart => ({
      ...part,
      tracks: part.tracks.flatMap(
        (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack[] => {
          if (track.start === time || track.end === time) boundary = true;
          if (track.start >= time || track.end < time || track.start >= track.end) return [];
          latest = Math.max(latest, track.start);
          active = true;
          return [track.end === time ? { ...track, end: opened } : track];
        },
      ),
    }),
  );
  const read: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(
    { ...context, beneath },
  );
  // At an internal splice the entering tracks, unlike the outgoing display,
  // include the tracks that end exactly here. Away from a splice the contact
  // search has already measured the same pose and delayed frames.
  const entered: ReturnType<typeof read> = displayed === undefined || boundary
    ? read(time) : { success: true, value: displayed };
  if (!entered.success) return entered;
  const posture: IAutoMovieMotionHumanPosture = entered.value;
  if (!active) {
    if (time !== context.entry.time - context.offset)
      return withContactWarnings(flightIncomingUnsupported(time, context.offset + time, posture.root), entered);
    return { ...entered, value: { posture, motion: undefined } };
  }
  // The quadratic one-sided difference used by readHumanEntry keeps the
  // exact tangent of a ballistic root. Stay inside the incoming display.
  const step: number = Math.min(0.0001, (time - latest) / 3);
  if (time - step === time || time - 2 * step === time - step)
    return withContactWarnings(flightIncomingUnsupported(time, context.offset + time, posture.root), entered);
  const previous: ReturnType<typeof read> = read(time - step);
  if (!previous.success) return withContactWarnings(previous, entered);
  const first: ReturnType<typeof read> = read(time - 2 * step);
  if (!first.success) return withContactWarnings(first, entered, previous);
  return withContactWarnings({ success: true, value: {
    posture,
    motion: (point: FlightIncomingPoint): IAutoMovieVector3 => {
      const end: IAutoMovieVector3 = point(posture);
      const prior: IAutoMovieVector3 = point(previous.value);
      const start: IAutoMovieVector3 = point(first.value);
      const inverse: number = 0.5 / step;
      function rate(axis: keyof IAutoMovieVector3): number {
        return (3 * (end[axis] - prior[axis]) - (prior[axis] - start[axis])) * inverse;
      }
      return { x: rate("x"), y: rate("y"), z: rate("z") };
    },
  } }, entered, previous, first);
}
