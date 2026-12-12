import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IArchetypeTowingFront } from "./IArchetypeTowingFront";
import type { IArchetypeTowingPreparedHeightResult } from "./IArchetypeTowingPreparedHeightResult";
import type { IArchetypeTowingPreparedPoseResult } from "./IArchetypeTowingPreparedPoseResult";

/**
 * Prepared geometric operations read by the existing planar heading
 * integrator.
 */
export interface IArchetypeTowingPrepared<Id extends string> {
  /**
   * Front steering, or null for one planar link.
   */
  front: IArchetypeTowingFront<Id> | null;
  /**
   * Rear-to-front longitudinal separation, metres; zero for one link.
   */
  body: number;
  /**
   * Horizontal reach and model-X pitch at a world hitch/ground height.
   */
  height: (hitch: number, ground: number) => AutoMovieArchetype.IAdmission<IArchetypeTowingPreparedHeightResult>;
  /**
   * The ground datum under the axle for a hitch and a heading: the trajectory
   * datum without declared terrain, else the height that puts the wheel on
   * the authored plane under the axle.
   */
  ground: (hitch: IAutoMovieVector3, theta: number, datum: number) => AutoMovieArchetype.IAdmission<number>;
  /**
   * Place the supported vehicle and return front/drawbar travels.
   */
  pose: (
    hitch: IAutoMovieVector3,
    ground: number,
    theta: number,
    phi: number,
  ) => AutoMovieArchetype.IAdmission<IArchetypeTowingPreparedPoseResult<Id>>;
}
