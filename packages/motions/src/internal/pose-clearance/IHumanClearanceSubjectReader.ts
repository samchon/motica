import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import {
  type IHumanClearanceObstacleReader,
} from "./IHumanClearanceObstacleReader";
import type { IHumanClearanceSubjectsLaid } from "./IHumanClearanceSubjectsLaid";

export interface IHumanClearanceSubjectReader {
  /** Fixed shapes by their profile index, kept even if placements omit a bone. */
  profile?: IHumanClearanceObstacleReader["profile"] | undefined;
  read: (t: number) => IAutoMovieResult<IHumanClearanceSubjectsLaid, IAutoMovieMotionError, null>;
}
