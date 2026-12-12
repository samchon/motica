import type { IAutoMovieRigidTransform } from "@automovie/interface";

/**
 * The dismount's already-authored world trajectory receives this offset.
 */
export type HumanMountOffSupportsOffset = (t: number) => IAutoMovieRigidTransform;
