import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCue,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Write ordered section occurrences at authored seconds or along an advancing wave. */
export function createHumanSectionWaveCues(
  wave: IAutoMovieMotionHumanCue.ISectionWave,
): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, IAutoMovieScheduleCue[] | null> {
  // An untagged wave predates the tag; the type gives each form the other's
  // fields as `never`, so `times` marks the seconds form.
  const metres: boolean = wave.times === undefined;
  let values: readonly number[];
  let origin: number = 0;
  let rate: number = 1;
  if (wave.times !== undefined) values = wave.times;
  else {
    if (wave.start < 0)
      return refuseHumanMotion({
        kind: "parameter", axis: "start", value: wave.start,
        reason: "A section wave needs a nonnegative origin second",
        fix: "start the wave at or after the film origin",
      });
    if (wave.speed <= 0)
      return refuseHumanMotion({
        kind: "parameter", axis: "speed", value: wave.speed,
        reason: "A section wave needs a positive speed",
        fix: "give a speed above zero metres per second",
      });
    values = wave.distances;
    origin = wave.start;
    rate = wave.speed;
  }
  const field: string = metres ? "distances" : "times";
  if (values.length === 0)
    return refuseHumanMotion({
      kind: "parameter", axis: field, value: values,
      reason: "A section wave needs at least one section",
      fix: "supply at least one section",
    });

  const track: IAutoMovieScheduleCue[] = [];
  let previous: number = 0;
  let previousTime: number = origin;
  for (let index: number = 0; index < values.length; ++index) {
    const value: number = values[index]!;
    if (value < 0)
      return refused(index, value, `Section ${index} needs a nonnegative value`, "use a nonnegative starting value");
    if (value < previous)
      return refused(index, value, `Section ${index} is out of order`, "order the sections from first to last");

    const t: number = metres ? origin + value / rate : value;
    if (value > previous && t <= previousTime)
      return refused(index, value, `Section ${index} needs an advancing film second`, "use sections that advance at distinguishable film seconds", t);

    track.push({ name: "section", time: t });
    previous = value;
    previousTime = t;
  }
  return { success: true, value: track };

  function refused(
    index: number,
    value: number,
    reason: string,
    fix: string,
    time?: number,
  ): IAutoMovieResult.IFailure<IAutoMovieScheduleCue[] | null, IAutoMovieMotionError> {
    return {
      success: false,
      value: track.length === 0 ? null : track,
      errors: [toHumanMotionError({
        kind: "parameter", axis: `${field}[${index}]`, value, reason, fix,
      }, time)],
    };
  }
}
