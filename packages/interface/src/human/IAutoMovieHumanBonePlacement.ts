import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
/**
 * One bone's placement in Human registered coordinates.
 *
 * The position is in metres with +X forward, +Y up, and +Z anatomical left.
 * The rotation maps the bind geometry into this placement.
 */
export interface IAutoMovieHumanBonePlacement extends IAutoMovieRigidTransform {
  /** Bone id. */
  bone: string;

}
