import type { IAutoMovieSkeleton } from "@automovie/interface";

import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";
import { listHumanCaptureBodyCombinations } from "./listHumanCaptureBodyCombinations";
import { sweepHumanCaptureJoints } from "./sweepHumanCaptureJoints";

/**
 * List the poses of the whole-body comparison with MetaHuman (#5118): the
 * combinations of `listHumanCaptureBodyCombinations`, then the sweep of every
 * joint by `sweepHumanCaptureJoints`.
 *
 * @param skeleton The prepared skeleton whose ranges bound the sweep.
 * @returns The poses in the subjects' order.
 */
export function listHumanCaptureBodyEntries(
  skeleton: Pick<IAutoMovieSkeleton, "bones">,
): IHumanCapturePoseEntry[] {
  return [
    ...listHumanCaptureBodyCombinations(skeleton),
    ...sweepHumanCaptureJoints(skeleton),
  ];
}
