import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * The sprint start's crouch into the set position and its hold until the gun:
 * the hands on the start line, the front foot and the rear foot on their
 * blocks.
 *
 * The set position is solved from measured block settings and one measured
 * angle: the anthropometry-driven setting of Cavedon et al. (2019, PLoS One
 * 14:e0213979, table 2) puts the front block 0.60 of the leg's length behind
 * the line and the rear block 0.45 of it behind the front, and the front knee
 * stands at 90 degrees (their 90, SD 8; Harland and Steele 1997's "about 90").
 * The hands lie on the line a shoulder width apart with the four support frames
 * fixed by the measured body. One whole-body fit (`sprintStartSet`) keeps those
 * supports, the front knee at 90, rear knee within 117 +/- 11 and front hip
 * within 43 +/- 6 degrees, and the centre of mass behind the line measured for
 * the performer's sex (22.9 cm for men, Slawinski et al. 2010; 16.2 cm for
 * women, Ciacci et al. 2017), read from the body, which must carry it.
 * Arm extension is free, rather than a fixed fraction consuming a degree of
 * freedom the measured posture needs. Hip height and the trunk's inclination
 * are results of that shared constrained fit.
 *
 * The crouch takes the runner's own seconds, drawn at their timing skill (about
 * 1.8 s for a novice and 1.3 s for an elite, provisional): the front foot
 * steps back to its block over the first half, the rear foot over the second,
 * while the hips travel and the trunk pitches down; the set is held, and the
 * action ends at the gun by default. With `drive`, the hands leave one
 * reaction after the gun and the rear foot leaves before the front foot. The
 * final contact is `blockExit`.
 *
 * The knee-down marks posture, the first free sprint stride, hurdles and relay
 * exchanges are outside this block-start action.
 */
export namespace IAutoMovieMotionHumanAthletics {
  /** Parameters. */
  export interface IParams {
    /**
     * The front foot. The placed front plate chooses the side when `on` is set
     * and this is absent. Otherwise defaults to `left`.
     */
    front?: "left" | "right";

    /**
     * Scene id of the starting block. Its `front` and `rear` pedal affordances
     * are the plates that bear the feet. Absent uses the body-scaled track
     * setup.
     */
    on?: string;

    /**
     * Seconds held in the set, at least 0; 1.5 when absent.
     *
     * @minimum 0
     */
    hold?: number;

    /**
     * The drive from the gun to the front block's exit, seconds, positive; the
     * action ends at the gun when absent.
     *
     * @exclusiveMinimum 0
     */
    drive?: number;

    /**
     * How it is performed (`IAutoMovieMotionManner`): its pace and effort time
     * the crouch, the set and the drive, the reaction to the gun keeping its
     * own seconds; its intensity and effort size the drive's excursions off
     * the set (the hips' push, the trunk's rise and the rear foot's recovery).
     * The set keeps its contacts and measured offsets. Neutral when absent.
     */
    manner?: IAutoMovieMotionManner;
  }
}
