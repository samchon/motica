import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import type { IOfContext as IHumanSupportFrameOfContext } from "./IOfContext";

/**
 * What `HumanSupportFrame.at` reads of an action's context: the entry's
 * support, a prop's frame and a performer's posed bones.
 */
export interface IAtContext extends IHumanSupportFrameOfContext, Pick<IAutoMovieMotionHumanActionContext, "notice"> {
  /**
   * A prop's frame over film seconds.
   */
  prop(
    subject: string,
  ): Pick<IAutoMovieMotionHumanPropReader, "frame" | "prepareSite">;

  /**
   * A performer's body and posed bones.
   */
  performer(
    subject: string,
  ): Pick<IAutoMovieMotionHumanPerformerReader, "body" | "prepareBones">;
}
