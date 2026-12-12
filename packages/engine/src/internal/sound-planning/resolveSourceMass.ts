import {
  IAutoMovieCompiledShotSource,
  IAutoMovieVector3,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
} from "@automovie/interface";

import type { ISoundSubjectSample } from "../spatial-sound/ISoundSubjectSample";
import { productionSoundFinding } from "../sound-rendering/productionSoundFinding";
import { add } from "../vectors/vector3/add";
import { create } from "../vectors/vector3/create";
import { length } from "../vectors/vector3/length";
import { scale } from "../vectors/vector3/scale";
import { subtract } from "../vectors/vector3/subtract";
import type { ISoundMass } from "./ISoundMass";

/**
 * Combine an event's sampled subjects into one extended incoherent source.
 *
 * The source says where the sound comes from, how much of it there is, and how
 * far it is spread. Each member counts as one equal, mutually uncorrelated
 * source, so subject centroids combine by member count. The parallel-axis
 * identity combines each subject's modeled variance:
 *
 *     variance = sum_i n_i (variance_i + |centroid_i - centroid|^2) / sum_i n_i
 *
 * The sampler of each subject owns a group's own uniform-box radius.
 *
 * @param compiled The compiled shot, which names the shot in the refusal.
 * @param subjects The event's subject ids, named in the refusal.
 * @param current Each subject's current sample, or undefined where it has no
 *   spatial resolution.
 * @returns The combined centroid, member count and variance.
 * A subject table with no resolved member produces a coverage finding.
 */
export function resolveSourceMass(
  compiled: IAutoMovieCompiledShotSource,
  subjects: readonly string[],
  current: readonly (ISoundSubjectSample | undefined)[],
  path: string,
): IAutoMovieResult<ISoundMass, IAutoMovieConstraintError, null> {
  const resolved: ISoundSubjectSample[] = current.filter(
    (source) => source !== undefined,
  );
  const count: number = resolved.reduce(
    (sum: number, mass: ISoundMass): number => sum + mass.count,
    0,
  );
  if (count === 0)
    return { success: false, value: null, errors: [productionSoundFinding(
      "coverage", path, subjects, "At least one spatially resolved source member",
      `Sound event in shot "${compiled.shot.id}" has no spatially resolved subject among ${subjects.join(", ")}.`,
      "Place a sound-producing subject or choose a subject present in the shot.",
    )] };
  const centroid: IAutoMovieVector3 = scale(
    resolved.reduce(
      (sum: IAutoMovieVector3, mass: ISoundMass): IAutoMovieVector3 =>
        add(sum, scale(mass.centroid, mass.count)),
      create(),
    ),
    1 / count,
  );
  const variance: number =
    resolved.reduce((sum: number, mass: ISoundMass): number => {
      const offset: number = length(
        subtract(mass.centroid, centroid),
      );
      return sum + mass.count * (mass.variance + offset * offset);
    }, 0) / count;
  return { success: true, value: { centroid, count, variance } };
}
