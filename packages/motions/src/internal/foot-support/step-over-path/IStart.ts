import type { AutoMovieHumanSide, IAutoMovieMotionHumanStep, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanFramePrepared } from "../../stair-contact/IHumanFramePrepared";

/** Entry anchors and crossing distances in the same level heading frame. */
export interface IStart {
  readonly origin: IAutoMovieVector3;
  readonly feet: Record<AutoMovieHumanSide, IAutoMovieVector3>;
  readonly framed: IHumanFramePrepared;
  readonly standOff: IAutoMovieMotionHumanStep.IStandOff;
  readonly leg: number;
  readonly heelRoom: number;
  readonly farthestLanding: number;
}
