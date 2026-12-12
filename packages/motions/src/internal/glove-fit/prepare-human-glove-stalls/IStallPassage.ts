import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanGloveProbe } from "../IHumanGloveProbe";

export interface IStallPassage {
  depth(
    place: (probe: IHumanGloveProbe) => IAutoMovieRigidTransform,
    minimum: number,
  ): number | undefined;
  admitClear(final: IAutoMovieMotionHumanPosture, time: number): readonly IAutoMovieMotionError[] | undefined;
  certifyPassage(
    tracks: readonly IAutoMovieMotionHumanPreparedJoint[],
    read: (t: number) => IAutoMovieMotionHumanPosture,
    clear: number,
  ): readonly IAutoMovieMotionError[] | undefined;
}
