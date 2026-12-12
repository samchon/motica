import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ballistic } from "../custody/ballistic";
import {
  launches as throwObjectLaunchLaunches,
} from "../throwing/throw-object-launch/launches";
import {
  prepareAimed as throwObjectLaunchPrepareAimed,
} from "../throwing/throw-object-launch/prepareAimed";
import type {
  IThrowInReleaseResult,
} from "./throw-in-release/IThrowInReleaseResult";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the soccer throw-in's held ball release: through `at` the authored
 * `flightDuration` after the release, or along the line rising at `degrees`
 * when no time is given.
 */
export function throwInRelease(
  params: IAutoMovieMotionHumanBallSport.IParams,
  clock: IAutoMovieMotionClock,
  point: IAutoMovieVector3,
  degrees: number,
  offset: number = 0,
): IAutoMovieResult<IThrowInReleaseResult | undefined, IAutoMovieMotionError, null> {
  const { prop, at, flightDuration }: IAutoMovieMotionHumanBallSport.IParams =
    params;
  if (prop === undefined) return { success: true, value: undefined };
  if (at === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "at",
      value: null,
      feasible: { kind: "alternatives", values: [] },
      reason: `a throw-in of ${prop} needs the point its path passes through`,
      fix: "give `at`, or leave out `prop` for an implied ball",
    }, offset);
  const duration: ReturnType<typeof admitHumanNumericRange> | undefined =
    flightDuration === undefined ? undefined : admitHumanNumericRange("flightDuration", flightDuration, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
  if (duration?.success === false) return duration;
  const time: number = clock.time("stroke");
  const velocity: IAutoMovieVector3 | undefined =
    duration === undefined
      ? throwObjectLaunchPrepareAimed(degrees)(point, at)
      : ballistic(point, at, duration.value);
  if (velocity === undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis: "at",
      value: at,
      reason: `a throw-in rising at ${degrees} degrees cannot reach a point above that line or straight above the release`,
      fix: "aim at a point farther ahead or lower",
    }, offset + time, point);
  const ratio: number = time / clock.end;
  return {
    success: true,
    value: {
      contacts: (["left", "right"] as const).map(
        (side: AutoMovieHumanSide): IAutoMovieMotionHumanContactWindow => ({
          part: `${side}Hand`,
          kind: "grip",
          start: 0,
          end: ratio,
          support: { kind: "prop", subject: prop },
        }),
      ),
      launches: throwObjectLaunchLaunches(prop, undefined, {
        point,
        velocity,
        time,
        target: at,
      }),
    },
  };
}
