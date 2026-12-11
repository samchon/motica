import type { AutoMovieHumanoidBone, IAutoMovieResolvedBones } from "@automovie/interface";

import type { IHumanFitExteriorPair } from "./IHumanFitExteriorPair";

/** The fixed collider order and its signed contact readings for each fit iterate. */
export interface IHumanBodyFitExterior {
  /** Posed bones in the order used by the contact Jacobian. */
  bones: readonly AutoMovieHumanoidBone[];

  /** Read the pairs at a solved posture, in the prepared collider layout. */
  read(bones: IAutoMovieResolvedBones): IHumanFitExteriorPair[];
}
