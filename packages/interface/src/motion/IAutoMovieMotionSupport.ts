import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/**
 * Data contracts of static support: an entity's centre of mass over its link
 * bodies and the polygon its planted effectors support it on.
 *
 * `AutoMovieEngineMotionSupport` reads them. The margin of the centre's ground
 * projection inside the support polygon is the static stability margin of
 * McGhee and Frank (1968).
 */
export namespace IAutoMovieMotionSupport {
  /** A point mass, or the total of several. */
  export interface IMass {
    /**
     * Mass, kilograms; positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /** Its centre, world metres. */
    centre: IAutoMovieVector3;
  }

  /** World point masses or a combined centre, with any authored mass findings. */
  export type IResult<Value> =
    IAutoMovieResult<Value, IAutoMovieConstraintError, null>;
}
