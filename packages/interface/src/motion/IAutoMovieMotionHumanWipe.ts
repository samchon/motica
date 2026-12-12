import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanBalance } from "./IAutoMovieMotionHumanBalance";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/**
 * Parameters for wiping a level work surface with the flat palm while standing.
 *
 * The palm circles the authored patch centre `count` times, with a nominal
 * radius of `wipe.radiusShare` times the forearm length. The seed draws one
 * pass size through `trace.amplitude`, with less scatter at higher skill.
 * The palm reaches the drawn circle at `ready` (`strokeStart`), keeps its
 * contact through `strokeEnd` (`relax`), then returns. The performer leans if
 * needed to reach. Move the patch or the performer nearer if the circle
 * remains beyond reach. The preferred working height is 200 to 250 mm below
 * the elbow (Li, Chang and Zhang 2024, Sensors 24:7056).
 */
export namespace IAutoMovieMotionHumanWipe {
  /** Parameters. */
  export interface IParams {
    /**
     * A balancing shift (`IAutoMovieMotionHumanBalance`): one closed-form shift
     * of its part, scaled by its weight between its two event-named instants,
     * each field absent taking the law's recommendation. Absent, none: the
     * posture is the law's own kinematic one with no balance shift or
     * centre-of-mass reading.
     */
    balance?: IAutoMovieMotionHumanBalance;

    /** The middle of the patch wiped, on the surface's top. */
    on: IAutoMovieMotionTarget;

    /** The hand; `right` when absent. */
    hand?: AutoMovieHumanSide;

    /**
     * How many circles, a whole number of at least 1. Uses `wipe.count` (3) when absent.
     *
     * @minimum 1
     * @multipleOf 1
     */
    count?: number;

    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }
}
