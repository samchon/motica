import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IQuadrupedRideTerminalEnd } from "./IQuadrupedRideTerminalEnd";

/**
 * A limb's exact terminal clearance and solve for its orientation and plane.
 */
export type QuadrupedRideTerminalBinding = (
  orientation: IAutoMovieQuaternion | undefined,
  lateral: boolean,
  normal?: IAutoMovieVector3,
) => IQuadrupedRideTerminalEnd;
