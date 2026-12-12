import type { IAutoMovieConstraintError } from "@automovie/interface";

import type { ISequence } from "./ISequence";
import { clearanceFinding } from "./clearanceFinding";

/**
 * Append every key boundary inside the shot, repeating a looping sequence.
 */
export function addSequenceBoundaries(
  result: number[],
  shotDuration: number,
  sequence: ISequence,
  path: string,
): IAutoMovieConstraintError | null {
  if (sequence.duration <= 0)
    return clearanceFinding(
      "range",
      `${path}.duration`,
      sequence.duration,
      "camera clearance cannot sample a motion sequence without a positive duration",
      "Use a positive sequence duration",
    );
  const cycles: number =
    sequence.loop !== "none" ? Math.ceil(shotDuration / sequence.duration) : 1;
  if (!Number.isSafeInteger(cycles) || cycles < 0)
    return clearanceFinding(
      "range",
      `${path}.duration`,
      sequence.duration,
      "camera clearance cannot enumerate a motion sequence whose cycle count is not a non-negative safe integer",
      "Use a duration that yields a non-negative safe integer number of cycles",
    );
  for (let cycle: number = 0; cycle < cycles; cycle++)
    for (const time of sequence.times) {
      const absolute: number =
        cycle * sequence.duration +
        (sequence.loop === "mirror" && cycle % 2 === 1
          ? sequence.duration - time
          : time);
      if (absolute > 0 && absolute < shotDuration) result.push(absolute);
    }
  return null;
}
