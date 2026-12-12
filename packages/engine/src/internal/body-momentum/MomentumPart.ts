import type {
  IAutoMovieCombinePhysicalMassProperties,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

/*
 * One model segment's rigid part under posed bones.
 */
export type MomentumPart = (
  bones: IAutoMovieResolvedBones,
) => IAutoMovieCombinePhysicalMassProperties.IPart;
