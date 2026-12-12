import type { IAutoMovieMotionHumanArmWrestle, IAutoMovieMotionMeeting } from "@automovie/interface";

import type { IArmWrestleBearing } from "./IArmWrestleBearing";

/** The seated pitch and dry bearing admitted for each role at the clasp. */
export interface IArmWrestleTabletop extends IAutoMovieMotionMeeting.ITabletop {
  pitch: Readonly<Record<IAutoMovieMotionHumanArmWrestle.Role, number>>;
  bearings: Readonly<Record<IAutoMovieMotionHumanArmWrestle.Role, IArmWrestleBearing>>;
}
