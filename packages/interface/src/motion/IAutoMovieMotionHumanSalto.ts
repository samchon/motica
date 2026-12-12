import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanFlight } from "./IAutoMovieMotionHumanFlight";

/**
 * A salto: a two-foot jump from standing whose flight turns the whole body
 * about its centre of mass, head over heels, sideways or about its long axis,
 * and ends in the air over the landing spot (`AutoMovieMotionHumanAerial.salto`).
 *
 * The crouch and push are the jump's. The take-off speed is the one that
 * reaches `apex` and comes down over `to`, and the flight's seconds follow
 * from it by gravity; the turns must fit those seconds, or the take-off cannot
 * meet them and the request is refused with the turns it can. The shape closes
 * after take-off and opens before touchdown. Play
 * `AutoMovieMotionHumanAerial.land` next.
 *
 * Cases: a standing back tuck (`somersaults: -1`, `tuck`); a front salto to a
 * spot ahead (`somersaults: 1`, `to`); a side salto (`axis: "sagittal"`); a
 * twisting salto (`somersaults: -1`, `twists: 1`, `straight`); a tour en l'air
 * (`somersaults: 0`, `twists: 2`, `straight`).
 *
 * Events: `takeoff`, `closed`, `apex`, `opened`, `touchdown`.
 */
export namespace IAutoMovieMotionHumanSalto {
  /** Parameters. */
  export interface IParams {
    /**
     * The root's rise above its take-off height, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    apex: number;

    /**
     * The spot on the landing surface the salto comes down on, read at the
     * start. The root lands over it as it stood over the floor beneath it.
     * Where it took off when absent.
     */
    to?: IAutoMovieMotionFrameTarget;

    /**
     * Seconds of the crouch and push before the feet leave; positive.
     *
     * @exclusiveMinimum 0
     */
    push: number;

    /**
     * Knee flexion at the deepest of the crouch, degrees in [0, 130]; 70 when absent.
     *
     * @minimum 0
     * @maximum 130
     */
    depth?: number;

    /** Whether the arms swing up with the push; they do when absent. */
    arms?: boolean;

    /**
     * Somersault turns; positive tips the head forward, negative back, 0 for a
     * turn about the long axis alone.
     */
    somersaults: number;

    /** Twist turns; positive turns to the left. None when absent. */
    twists?: number;

    /** The axis somersaulted about; `transverse` when absent. */
    axis?: IAutoMovieMotionHumanFlight.IMeasureRotate["axis"];

    /** The shape held between closing and opening. */
    shape: IAutoMovieMotionHumanFlight.Shape;
  }
}
