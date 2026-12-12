import type {
  IAutoMovieMotionHumanContactWindow,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IArmWrestleBearing } from "./IArmWrestleBearing";

/** The seated pose and its verified elbow support. */
export interface IArmWrestleElbowPlacement {
  pose: IAutoMoviePose;
  support: IAutoMovieRigidTransform;
  pitch: number;
  bearing: IArmWrestleBearing;
}

/** Trial pose with a measured material bearing. */
export interface IArmWrestleElbowTrial {
  pose: IAutoMoviePose;
  pitch: number;
  bearing: IAutoMovieMotionHumanContactWindow.IMaterial;
}
