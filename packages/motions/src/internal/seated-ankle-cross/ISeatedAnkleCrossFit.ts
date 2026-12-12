import type {
  IAutoMovieMotionHumanContactWindowGround,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ISeatedAnkleCrossChair } from "./ISeatedAnkleCrossChair";

/** Authored bearing and optional chair solids used to admit the crossing. */
export interface ISeatedAnkleCrossFit {
  readonly station: IAutoMovieVector3;
  readonly floor: IAutoMovieMotionHumanContactWindowGround;
  readonly chair?: ISeatedAnkleCrossChair;
  readonly report?: (detail: string) => void;
}
