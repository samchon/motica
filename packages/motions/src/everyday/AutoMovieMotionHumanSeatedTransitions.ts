import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanCrossAnkleOverKnee,
  IAutoMovieMotionHumanSeatedHeelBounce,
  IAutoMovieMotionHumanSit,
} from "@automovie/interface";

import { seatedTransitionsCrossAnkleOverKnee } from "../internal/seated-transitions/seatedTransitionsCrossAnkleOverKnee";
import { seatedTransitionsRise } from "../internal/seated-transitions/seatedTransitionsRise";
import { seatedTransitionsSeatedHeelBounce } from "../internal/seated-transitions/seatedTransitionsSeatedHeelBounce";
import { seatedTransitionsShift } from "../internal/seated-transitions/seatedTransitionsShift";
import { seatedTransitionsSit } from "../internal/seated-transitions/seatedTransitionsSit";
import { seatedTransitionsSitCarried } from "../internal/seated-transitions/seatedTransitionsSitCarried";

/** Sit, rise or move along a seat. */
export namespace AutoMovieMotionHumanSeatedTransitions {
  /** A seated rise with named cue seconds. */
  export interface IRise {
    /** The second the seat stops bearing. */
    seatOff: number;

    /** The second standing is established. */
    standing: number;

    /** The whole action's seconds, including any hold in standing. */
    seconds: number;

    /** The hands push from the thighs when no surface is specified. */
    push?: "thighs" | "armrests";
  }

  /**
   * A shift along the current seat. Each cue second the author leaves out
   * comes from the body's measured slide (`AutoMovieMotionHumanBase.measureScoot`).
   */
  export interface IShift extends Omit<
    IAutoMovieMotionHumanBase.IScoot,
    "phases" | "times"
  > {
    /**
     * The second the hips have unweighted. When absent, the slide's
     * unweighting share of its seconds, so the slide starts as the act does.
     */
    seatOff?: number;

    /**
     * The second the hips reseat. When absent, `seatOff` plus the slide's
     * seconds between its two seat events.
     */
    seatContact?: number;

    /**
     * The whole action's seconds, including any hold on the seat. When
     * absent, the act ends as the slide does, with the seat bearing fully.
     */
    seconds?: number;
  }

  /**
   * Lowers the performer onto a chair, bench or stool and holds the seat.
   *
   * Face within 20 degrees of the seat's heading. The trunk flexes forward
   * as the hips lower, following the stand-to-sit phases measured by Kralj,
   * Jaeger and Munih (1990). The seating command uses a provisional contact
   * at 75% of the descent and keeps the authored hold in seconds.
   * The same command mounts a high or astride seat on its own fitted clock.
   *
   * `commit` closes the cut to `stand`. `seatContact` opens the cut to
   * `rise` and begins seat bearing. `seated` opens the cut to `shift`.
   *
   * @param context The entered performer, seat and seated posture options.
   * @returns Seat and limb supports on the fitted clock, ending seated.
   * @throws {Error} When the seat is too low or out of
   *   reach, the entry faces too far aside, a requested lean lacks a backrest,
   *   or the hold cannot accommodate the requested leg posture.
   * @see https://doi.org/10.1016/0021-9290(90)90005-N
   * @mechanics delegated
   */
  export function sit(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams>,
  ): ReturnType<typeof seatedTransitionsSit> {
    return seatedTransitionsSit(context);
  }

  /**
   * Mounts a high or astride seat, including a seat on a moving carrier.
   *
   * Supply the seat at its action-entry position and name the carrier in
   * `seat.carrier` when it owns the seat. Seat bearing follows that carrier
   * from `seatContact`. Floor plants stay on the floor until release.
   * The mount route applies above 1.2 times the body's popliteal height
   * or when the seat is astride. A lower chair uses the descent in {@link sit}.
   * An astride mount can bear first on its near footrest while the other
   * leg crosses, following Geutjens, Clayton and Kuhnke (2008).
   * The mount uses provisional timing and the cut windows of {@link sit}.
   *
   * @param context The performer, seat, optional carrier and seated hold.
   * @returns The fitted seat transfer, ending seated.
   * @throws {Error} As {@link sit}, or for a mount
   *   started on a side the seat excludes.
   * @see https://doi.org/10.1016/j.tvjl.2007.03.025
   * @mechanics delegated
   */
  export function sitCarried(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams>,
  ): ReturnType<typeof seatedTransitionsSitCarried> {
    return seatedTransitionsSitCarried(context);
  }

  /**
   * Rise from a stationary seat onto the grounded feet.
   *
   * `seatOff` releases the seat and `standing` is decisive. The planted
   * stance can pass into a stand or walk from `standing`.
   *
   * @param context The seated entry, push preference and authored seconds.
   * @returns The prepared seat release and standing stance.
   * @throws {Error} For invalid timing, unavailable
   *   hand supports, or a seat that needs a dismount.
   * @mechanics delegated
   */
  export function rise(
    context: IAutoMovieMotionHumanActionContext<IRise>,
  ): ReturnType<typeof seatedTransitionsRise> {
    return seatedTransitionsRise(context);
  }

  /**
   * Shift one place along the current stationary seat.
   *
   * Follow the authored `seatOff` and `seatContact` cues. Each cue the author
   * leaves out, and the act's seconds, come from the slide this body takes
   * for the distance (`AutoMovieMotionHumanBase.measureScoot`). The decisive
   * `seatContact` opens a cut into another shift or rise.
   *
   * @param context The seated entry, shift direction and any authored seconds.
   * @returns The prepared shift and reseated stance.
   * @throws {Error} For invalid timing, a moving seat,
   *   or a shift beyond the reach of the feet.
   * @mechanics delegated
   */
  export function shift(
    context: IAutoMovieMotionHumanActionContext<IShift>,
  ): ReturnType<typeof seatedTransitionsShift> {
    return seatedTransitionsShift(context);
  }

  /**
   * Rest one ankle across the other knee and return it to the floor.
   *
   * Start seated with both feet on the ground. The seat and the opposite
   * foot keep their supports. The fitted leg remains inside its clinical hip
   * and knee limits and clears the other leg and named stationary chair solids.
   * `ankleContact` begins the hold, `ankleRelease`
   * starts the return, and `footDown` opens the cuts into a rise or a repeat.
   * The lift and return each use a provisional 0.85 s at normal tempo.
   *
   * @param context The seated entry, raised side and authored hold seconds.
   * @returns The prepared cross and return, ending on the entered seat.
   * @throws {Error} For an incompatible seat or entry,
   *   an unreachable knee or sweep, or an invalid hold or travel time.
   * @see https://doi.org/10.1186/s12891-021-04487-z
   * @mechanics delegated
   */
  export function crossAnkleOverKnee(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrossAnkleOverKnee>,
  ): ReturnType<typeof seatedTransitionsCrossAnkleOverKnee> {
    return seatedTransitionsCrossAnkleOverKnee(context);
  }

  /**
   * Raise and return the heel for a stated number of beats while seated.
   *
   * Enter on a stationary seat with both feet planted. The moving foot
   * rocks by the authored angle around its planted ball, and the other foot
   * stays down. `heelPeak` marks the first peak and `heelDown` enables the
   * cuts into a rise or another set of beats. Cadence stays in film seconds.
   *
   * @param context The seated entry, foot, count, cadence and rocker angle.
   * @returns The prepared beats and their retained seat and foot supports.
   * @throws {Error} For a missing or moving seat,
   *   unplanted feet, invalid timing, or an unreachable rocker angle.
   * @see https://doi.org/10.1038/s41598-019-43824-0
   * @mechanics delegated
   */
  export function seatedHeelBounce(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSeatedHeelBounce>,
  ): ReturnType<typeof seatedTransitionsSeatedHeelBounce> {
    return seatedTransitionsSeatedHeelBounce(context);
  }
}
