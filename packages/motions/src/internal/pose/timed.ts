import type { IAutoMovieMotionError, IAutoMovieMotionHumanPhases, IAutoMovieResult } from "@automovie/interface";

import type { IKeyed } from "./IKeyed";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the ordered authored key times and their first rejected key. */
export function preparePoseKeyTimes<Instant extends string>(
  phases: IAutoMovieMotionHumanPhases<Instant>,
  keys: readonly IKeyed<Instant>[],
): IAutoMovieResult<number[], IAutoMovieMotionError, null> {
  if (keys.length < 2)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "keys",
      value: keys.length,
      feasible: { kind: "range", minimum: 2, maximum: null, unit: "" },
      reason: `${keys.length} key cannot make a movement`,
      fix: "give at least two keys at rising instants",
    });
  const times: number[] = keys.map((key: IKeyed<Instant>): number =>
    phases.time(key.time),
  );
  for (const [i, time] of times.entries()) {
    if (i > 0 && time <= times[i - 1]!)
      return refuseHumanMotion({
        kind: "parameter",
        axis: `keys[${i}].time`,
        value: keys[i]!.time,
        feasible: {
          kind: "range",
          minimum: times[i - 1]!,
          maximum: null,
          unit: "s",
          open: "minimum",
        },
        reason: `"${keys[i]!.time}" falls at ${time} s, not after the key before at ${times[i - 1]} s`,
        fix: "order the keys by their instants, each after the one before",
      });
  }
  return { success: true, value: times };
}
