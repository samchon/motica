import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import type { IHumanClearanceFramed } from "./IHumanClearanceFramed";
import {
  type IHumanClearanceSubjectReader,
} from "./IHumanClearanceSubjectReader";

export interface IHumanClearanceFramedReader {
  profile: () => IHumanClearanceSubjectReader["profile"];
  read: (t: number) => IAutoMovieResult<readonly IHumanClearanceFramed[], IAutoMovieMotionError, null>;
}
