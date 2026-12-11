import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanPostureHeadingAngles } from "../body-kinematics/humanPostureHeadingAngles";
import { prepareFindPreparedSegment } from "../prepared-track-sampling/prepareFindPreparedSegment";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IFlightLandingTouchdown } from "./IFlightLandingTouchdown";
import { refuseFlightLanding } from "./refuseFlightLanding";

/** Recover a keyed arc's incoming root and vertical tangent at its last key. */
export function flightLandingTouchdown(
  context: IAutoMovieMotionHumanActionContext,
  time: number,
): IAutoMovieResult<IFlightLandingTouchdown, IAutoMovieMotionError, null> {
  const parts: readonly IAutoMovieMotionHumanPreparedPart[] = context.beneath ?? [];
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(
    context,
  );
  for (let i: number = parts.length - 1; i >= 0; --i) {
    const part: IAutoMovieMotionHumanPreparedPart = parts[i]!;
    for (let k: number = part.tracks.length - 1; k >= 0; --k) {
      const track: IAutoMovieMotionHumanPreparedTrack = part.tracks[k]!;
      if (track.start >= time || track.end < time) continue;
      if (track.type === "posture" && track.channels.includes("root"))
        return refuseFlightLanding("time", time, "the incoming posture has no keyed root tangent", context.offset + time);
      if (track.type !== "root") continue;
      const { position, rotation } = track;
      const arc: boolean = part.ends === undefined && position.times.length === 2 && position.degree === 3 &&
        position.coefficients[2] === 0 && position.coefficients[3] === 0 &&
        position.coefficients[6] === -AutoMovieEngineGravity.STANDARD / 2 && position.coefficients[7] === 0 &&
        position.coefficients[10] === 0 && position.coefficients[11] === 0;
      if (part.ends?.kind !== "airborne" && !arc)
        return refuseFlightLanding("base", part.ends?.kind, "the incoming root track must belong to an airborne part", context.offset + time);
      const segment: number = prepareFindPreparedSegment(position)(time);
      // At an interior key, the preceding polynomial supplies the incoming rate.
      const incoming: number = position.times[segment] === time && segment > 0
        ? segment - 1
        : segment;
      const elapsed: number = Math.max(
        0,
        Math.min(time, position.times[position.times.length - 1]!) - position.times[incoming]!,
      );
      const first: number = (incoming * 3 + 1) * (position.degree + 1);
      let rate: number = 0;
      for (let degree: number = position.degree; degree > 0; --degree)
        rate = rate * elapsed + degree * position.coefficients[first + degree]!;
      const observed: ReturnType<typeof beneath> = beneath(track.end === time ? Math.max(track.start, time - 2 * Number.EPSILON * Math.abs(time)) : time);
      if (!observed.success) return observed;
      return { ...observed, value: {
        posture: {
          ...observed.value,
          ...humanPostureHeadingAngles(prepareReadPreparedRotation(rotation)(time)),
          root: prepareReadPreparedVector(position)(time),
        },
        speed: -rate,
      } };
    }
  }
  if (context.entry.base.kind === "airborne" && time === context.entry.time - context.offset) {
    const entry: ReturnType<typeof beneath> = beneath(time);
    return entry.success ? { ...entry, value: { posture: entry.value, speed: -context.entry.velocity.linear.y } } : entry;
  }
  return refuseFlightLanding(
    "base",
    context.entry.base.kind,
    "touchdown needs an airborne entry or an incoming keyed flight",
    context.offset + time,
  );
}
