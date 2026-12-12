import type {
  IAutoMovieCombinePhysicalMassProperties,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import type { MomentumPart } from "./MomentumPart";
import { prepareMomentumPart } from "./prepareMomentumPart";

export function prepareResolveMomentumParts(
  model: IAutoMovieResolveCenterOfMass.IModel,
): (
  bones: IAutoMovieResolvedBones,
) => IAutoMovieCombinePhysicalMassProperties.IPart[] {
  const pose: readonly MomentumPart[] = model.segments.map(
    prepareMomentumPart,
  );
  return (
    bones: IAutoMovieResolvedBones,
  ): IAutoMovieCombinePhysicalMassProperties.IPart[] =>
    pose.map(
      (
        part: MomentumPart,
      ): IAutoMovieCombinePhysicalMassProperties.IPart => part(bones),
    );
}
