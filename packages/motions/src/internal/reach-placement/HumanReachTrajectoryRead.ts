import type { IAutoMovieHumanLimbGoal } from "@automovie/interface";

import type { IHumanReachSample } from "./IHumanReachSample";

/** A limb goal on the posture carried at an action second. */
export type HumanReachTrajectoryRead = IHumanReachSample<IAutoMovieHumanLimbGoal>;
