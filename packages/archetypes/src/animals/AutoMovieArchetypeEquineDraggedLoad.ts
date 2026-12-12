import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { leanEquineDraggedLoadArchetype } from "../internal/equine-body-placement/leanEquineDraggedLoadArchetype";
import { createEquineDraggedLoadArchetype } from "../internal/equine-equipment/createEquineDraggedLoadArchetype";
import type { AutoMovieArchetypeDragged } from "../vehicles/AutoMovieArchetypeDragged";
import { type AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";
import type { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedFooting } from "./AutoMovieArchetypeQuadrupedFooting";

/** Operations and parameter types for a load dragged by a harnessed equine. */
export namespace AutoMovieArchetypeEquineDraggedLoad {
  /**
   * A load dragged along the ground behind a harnessed horse: a plough cutting
   * its furrow, a harrow, a chained log or a sledge, its heading following the
   * trace line and its coupling kept a trace's length behind the horse's points
   * of draft.
   *
   * The pull point is the middle of the collar's two points of draft, carried
   * by the horse's trajectory placement (the stride's bob and nod, millimetres, are
   * left to the laid traces). The load's coupling is held `length` metres
   * behind it in plan, moving only along the line to it, the pursuit curve a
   * load on a fixed trace traces (a tractrix on a turn), integrated once by the
   * engine's trajectory integrator from a start straight behind the horse. The
   * load's heading is that line, so it follows the trace; its body lies on the
   * authored ground plane under its coupling
   * (`AutoMovieArchetypeQuadrupedFooting`, or level Y=0), lowered by the
   * plough's working `depth` so its share runs that deep in the furrow. Over
   * each headland interval in `lifts` the plough is lifted out, its share
   * raised to `lift` metres above the ground on minimum-jerk transitions of
   * `raise` seconds at each end. The traces are laid from the points of draft
   * to the whippletree's two ends on the coupling, as far apart as the points
   * of draft, and `lines` lays the driving lines from the bit rings to the
   * point a walking driver holds them at.
   *
   * Draught is declared, not simulated: a plough's draught grows linearly with
   * its depth (Davies, J. Agric. Sci.), and the author states the load's
   * draught and the horse's capacity; a load whose draught exceeds that
   * capacity is refused.
   *
   * @param ride The horse's ride.
   * @param horse The harnessed horse it rides.
   * @param load A load from `AutoMovieArchetypeDragged.create`.
   * @param params The trace length, depth, headland lifts, declared draught and
   *   capacity, and footing.
   * @returns The load's ride or findings about the harness, load, trace or ground.
   */
  export function create(
    ride: AutoMovieArchetypeRide.IRide<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    >,
    horse: AutoMovieArchetype<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    >,
    load: AutoMovieArchetype<
      AutoMovieArchetypeDragged.Affordance,
      AutoMovieArchetypeDragged.Dimension
    >,
    params: AutoMovieArchetypeEquineDraggedLoad.IParams,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquineDraggedLoad.IRide> {
    return createEquineDraggedLoadArchetype(ride, horse, load, params);
  }

  /** A side of the horse and the load. */
  export type Side = "left" | "right";

  /**
   * The horse's forward lean into its collar at its full declared capacity,
   * degrees nose-down: an authored estimate, no measured lean having been
   * read.
   */
  export const LEAN: number = 8;

  /**
   * The horse's forward lean under a declared draught, for its trajectory's `lean`
   * (`AutoMovieArchetypeQuadruped.IRideTrajectory.lean`): `LEAN` degrees scaled by
   * the share of the horse's declared capacity the load's declared draught
   * takes, held through the take: the horse is under its load from the first
   * second.
   *
   * @param draught The load's declared draught, newtons.
   * @param capacity The horse's declared capacity, newtons, positive.
   * @returns The lean in degrees, positive nose-down, at each film second.
   */
  export function lean(
    draught: number,
    capacity: number,
  ): AutoMovieArchetypeQuadruped.RideLean {
    return leanEquineDraggedLoadArchetype(draught, capacity);
  }

  /** A headland interval the plough is lifted over, film seconds. */
  export interface ILift {
    /** The film second the lift begins. */
    from: number;
    /** The film second the plough is back at work. */
    to: number;
  }

  /** The drag. */
  export interface IParams {
    /**
     * The trace's length in plan from the points of draft to the coupling,
     * metres.
     */
    length: number;
    /** The share's working depth below the ground, metres; 0 when absent. */
    depth?: number;
    /** Headland intervals the plough is lifted over. */
    lifts?: readonly ILift[];
    /** The share's height above the ground when lifted, metres; 0 when absent. */
    lift?: number;
    /** Seconds each lift and lowering takes; 1 when absent. */
    raise?: number;
    /** The load's declared draught, newtons. */
    draught: number;
    /** The horse's declared draught capacity, newtons. */
    capacity: number;
    /** The authored ground; level Y=0 when absent. */
    footing?: AutoMovieArchetypeQuadrupedFooting.IScene;
  }

  /** One second of the dragged load. */
  export interface ISample {
    /** The load. */
    archetype: AutoMovieArchetype<
      AutoMovieArchetypeDragged.Affordance,
      AutoMovieArchetypeDragged.Dimension
    >;
    /** Its world placement. */
    placement: IAutoMovieTransform;
    /** The traces, collar to whippletree. */
    traces: readonly AutoMovieArchetypeRide.ILineState[];
    /**
     * How far the load is lowered below lying on the ground, metres: the
     * working depth, negative while lifted.
     */
    depth: number;
  }

  /** The dragged load by film second. */
  export interface IRide {
    /** The horse ride's duration. */
    duration: number;
    /** The load at a film second, held at the ride's ends outside it. */
    at: (t: number) => AutoMovieArchetype.IAdmission<ISample>;
    /**
     * The horse's driving lines at a film second, from its bit rings to the
     * world point a walking driver holds them at, such as a ploughman's
     * shoulder they run over.
     */
    lines: (
      t: number,
      held: IAutoMovieVector3,
    ) => AutoMovieArchetype.IAdmission<readonly AutoMovieArchetypeRide.ILineState[]>;
  }
}
