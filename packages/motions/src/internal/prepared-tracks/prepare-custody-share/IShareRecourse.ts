import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import type { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import type { IShareBinding } from "./IShareBinding";
import type { IShareHands } from "./IShareHands";

export interface IShareRecourse {
  context: IAutoMovieMotionHumanActionContext;
  props: IAutoMovieMotionHumanCustody.IShare<string>;
  setup: IShareHands;
  bindings: readonly IShareBinding[];
  hands: (at: IShareHands["at"]) => IAutoMovieResult<readonly IAutoMovieMotionHumanPreparedPart[], IAutoMovieMotionError, null>;
  prepareKeys: (
    at: ReturnType<typeof prepareHumanBeneathObservation>,
  ) => IAutoMovieResult<IShareHands["at"], IAutoMovieMotionError, null>;
  initial: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>;
}
