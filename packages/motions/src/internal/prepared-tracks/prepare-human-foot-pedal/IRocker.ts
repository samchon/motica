import type {
  IAutoMovieMotionError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPlacement } from "./IPlacement";
import type { IPlateFrame } from "./IPlateFrame";

export interface IRocker {
  rest: IPlacement;
  step: number;
  at(frame: IPlateFrame, time: number): IAutoMovieResult<IPlacement, IAutoMovieMotionError, null>;
  admit(ankle: IAutoMovieVector3, rotation: IAutoMovieQuaternion, frame: IPlateFrame, time: number): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
}
