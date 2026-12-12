import type {
  IAutoMovieAcousticReceiver,
  IAutoMovieAcousticSource,
  IAutoMovieConstraintError,
  IAutoMovieResult,
} from "@automovie/interface";

import { ANALYSIS_EPSILON } from "../analysis-run/ANALYSIS_EPSILON";
import { length } from "../vectors/vector3/length";
import { subtract } from "../vectors/vector3/subtract";

/** Read the direct field or locate sources singular at the receiver. */
export function directField(
  sources: readonly IAutoMovieAcousticSource[],
  powers: readonly number[],
  receiver: IAutoMovieAcousticReceiver,
  receiverIndex: number,
): IAutoMovieResult<number, IAutoMovieConstraintError, null> {
  let energy: number = 0;
  const errors: IAutoMovieConstraintError[] = [];
  for (const [index, source] of sources.entries()) {
    const distance: number = length(
      subtract(receiver.position, source.position),
    );
    if (distance <= ANALYSIS_EPSILON) {
      errors.push({
        domain: "constraint", kind: "range", severity: "error",
        path: `$input.request.receivers[${receiverIndex}].position`,
        value: { source: source.id, distance },
        expected: `A distance greater than ${ANALYSIS_EPSILON} m from the source`,
        reason: `acoustic receiver "${receiver.id}" sits on source "${source.id}", where the inverse square law has no value`,
        fix: "Move the receiver away from the source position.",
        location: { point: receiver.position },
      });
      continue;
    }
    energy +=
      (powers[index]! * source.directivity) /
      (4 * Math.PI * distance * distance);
  }
  return errors.length === 0
    ? { success: true, value: energy }
    : { success: false, value: null, errors };
}
