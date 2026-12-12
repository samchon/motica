import type { IAutoMovieMotionError, IAutoMovieMotionHumanCustody, IAutoMovieResult } from "@automovie/interface";

import type { IShareKey } from "./IShareKey";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Resolve authored key times before reading frames or fitting arms. */
export function pathKeys<Instant extends string>(
  props: IAutoMovieMotionHumanCustody.IShare<Instant>,
  offset: number,
): IAutoMovieResult<readonly IShareKey[], IAutoMovieMotionError, null> {
  const keys: IShareKey[] = [];
  if (props.path.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "path",
      value: 0,
      reason: "the shared prop has no path pose",
      fix: "give its pose at one instant at least",
    }, offset);
  for (const [i, { time, pose }] of props.path.entries()) {
    const seconds: number = props.phases.time(time);
    if (
      seconds < 0 ||
      seconds > props.phases.end ||
      (i > 0 && seconds <= keys[i - 1]!.time)
    )
      return refuseHumanMotion({
        kind: "parameter",
        axis: `path[${i}].time`,
        value: seconds,
        reason: "each path key must follow the previous one inside the action",
        fix: "give one key per instant in clock order",
      }, offset + seconds);
    keys.push({ time: seconds, pose });
  }
  return { success: true, value: keys };
}
