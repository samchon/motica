import type {
  AutoMovieClinicalAxis,
  IAutoMovieAngleRange,
  IAutoMovieBone,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";

/**
 * Take every joint of a skeleton to its limits and midpoints, one joint and
 * one clinical axis at a time, as #5118's whole-body comparison with
 * MetaHuman requires.
 *
 * Sample each constrained axis at both limits and halfway from neutral to
 * each limit. If zero lies outside the interval, use the midpoint of the
 * interval instead. Omit zero and repeated angles. The
 * ranges are the skeleton's own, so the sweep follows the rig. A bone with a
 * right counterpart is swept on the right only, since the rig is mirrored,
 * and the root bone `hips`, which turns the whole figure, is skipped.
 *
 * @param skeleton The prepared skeleton whose constraints bound the sweep.
 * @returns One entry per joint, axis and angle, named
 *   `<bone>.<axis><degrees>`, in the skeleton's bone order.
 */
export function sweepHumanCaptureJoints(
  skeleton: Pick<IAutoMovieSkeleton, "bones">,
): IHumanCapturePoseEntry[] {
  const names: Set<string> = new Set(
    skeleton.bones.map((bone: IAutoMovieBone): string => bone.bone),
  );
  const entries: IHumanCapturePoseEntry[] = [];
  for (const bone of skeleton.bones) {
    if (bone.bone === "hips" || bone.constraint === null) continue;
    if (
      bone.bone.startsWith("left") &&
      names.has(`right${bone.bone.slice("left".length)}`)
    )
      continue;
    for (const axis of [
      "flexion",
      "abduction",
      "twist",
    ] satisfies AutoMovieClinicalAxis[]) {
      const range: IAutoMovieAngleRange | null = bone.constraint[axis];
      if (range === null) continue;
      const samples: number[] =
        range.min > 0 || range.max < 0
          ? [range.min, (range.min + range.max) / 2, range.max]
          : [range.min, range.min / 2, range.max / 2, range.max];
      const angles: number[] = samples.filter(
        (angle: number, index: number, all: number[]): boolean =>
          angle !== 0 && all.indexOf(angle) === index,
      );
      for (const angle of angles)
        entries.push({
          name: `${bone.bone}.${axis}${angle}`,
          joints: [
            {
              bone: bone.bone,
              flexion: axis === "flexion" ? angle : null,
              abduction: axis === "abduction" ? angle : null,
              twist: axis === "twist" ? angle : null,
            },
          ],
        });
    }
  }
  return entries;
}
