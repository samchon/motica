import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

import type { IInfluenceKeyTime } from "../trunk-authoring/IInfluenceKeyTime";
import type { IHumanTrunkPoseWrist } from "../trunk-pose/IHumanTrunkPoseWrist";

/** The fitted hinge interval and the goals fully held at the key. */
export interface IHumanTrunkWithinHingeKey {
  key: IInfluenceKeyTime;
  beneath: IAutoMovieMotionHumanPosture;

  /** The posture the hinge turns: `beneath`, with any held head goal's tuck. */
  carried: IAutoMovieMotionHumanPosture;
  held: readonly (IHumanTrunkPoseWrist | undefined)[];
  low: number;
  high: number;
}
