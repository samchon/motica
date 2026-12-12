import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IBall } from "./IBall";
import type { IPlaced } from "./IPlaced";

/** The admitted radius and a film-time reader for the centre and prop origin. */
export interface IPreparedBall {
  geometry: IPlaced;
  read(time: number): IAutoMovieResult<IBall & Pick<IAutoMovieRigidTransform, "position">, IAutoMovieMotionError, null>;
}
