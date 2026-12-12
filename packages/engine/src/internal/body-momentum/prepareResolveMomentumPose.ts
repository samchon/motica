import type {
  IAutoMovieCombinePhysicalMassProperties,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareResolveCenterOfMassMean } from "../center-of-mass/prepareResolveCenterOfMassMean";
import type { MomentumPart } from "./MomentumPart";
import type { IPosedBody } from "./IPosedBody";
import { prepareMomentumPart } from "./prepareMomentumPart";

export function prepareResolveMomentumPose(
  model: IAutoMovieResolveCenterOfMass.IModel,
): (
  bones: IAutoMovieResolvedBones,
) => IPosedBody {
  const pose: readonly MomentumPart[] = model.segments.map(
    prepareMomentumPart,
  );
  const mean: (
    read: (
      segment: IAutoMovieResolveCenterOfMass.ISegment,
      index: number,
    ) => IAutoMovieVector3,
  ) => IAutoMovieVector3 =
    prepareResolveCenterOfMassMean(model);
  return (
    bones: IAutoMovieResolvedBones,
  ): IPosedBody => {
    const posed: IAutoMovieCombinePhysicalMassProperties.IPart[] = [];
    const centre: IAutoMovieVector3 = mean(
      (
        _segment: IAutoMovieResolveCenterOfMass.ISegment,
        at: number,
      ): IAutoMovieVector3 => {
        const part: IAutoMovieCombinePhysicalMassProperties.IPart =
          pose[at]!(bones);
        posed.push(part);
        return part.centerOfMass;
      },
    );
    return { parts: posed, centre };
  };
}
