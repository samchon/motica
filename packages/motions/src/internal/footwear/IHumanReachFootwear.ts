import type { AutoMovieHumanSide, IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import type { IWardrobePropParams } from "../apparel/hands/IWardrobePropParams";

/** The admitted stage footwear exchange and the two limbs that perform it. */
export interface IHumanReachFootwear {
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>;
  foot: AutoMovieHumanSide;
  hand: AutoMovieHumanSide;
  remove: boolean;
}
