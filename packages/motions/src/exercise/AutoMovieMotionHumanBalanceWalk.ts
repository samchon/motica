import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareAuthoredBalanceWalk } from "../internal/balance-walking/prepareAuthoredBalanceWalk";

/** Actions along a beam or a staged line. */
export namespace AutoMovieMotionHumanBalanceWalk {
  /** An authored progression along the support or a keyed correction on it. */
  export type Params = IFootwork | IKeyed;

  /** Shared staging and clock for a line walk. */
  export interface ILine {
    /** The beam or line prop whose root frame the foot placements use. */
    on: string;

    /**
     * The named phases that time the transfer and settling hold. Footwork
     * reserves `footfall1`, `footfall2`, and so on for landing events.
     */
    phases: readonly IAutoMovieMotionHumanPhases.IPhase[];
  }

  /** Step from the two planted entry feet onto authored footprints. */
  export interface IFootwork extends ILine {
    /** Selects the footfall and pelvis planner. */
    type: "footwork";

    /** Footfalls in landing order, with at least one foot bearing throughout. */
    steps: readonly [IFootfall, ...IFootfall[]];

    /** Hip depths in metres at named phases. Omit to use the fitted height. */
    sink?: IAutoMovieMotionHumanBase.IFootwork<string>["sink"];

    /** Metres of swing clearance. Omit for the shared step clearance. */
    lift?: number;

    /** Optional balance pole already held in both hands at entry. */
    pole?: string;
  }

  /** One footfall in the beam or line's material frame. */
  export interface IFootfall extends Omit<
    IAutoMovieMotionHumanBase.IFootfall<string>,
    "target"
  > {
    /** Bearing point, with +Y the surface normal and +Z the foot's heading. */
    target: IAutoMovieRigidTransform;
  }

  /** Fit a pause or a deliberate transfer through specified body poses. */
  export interface IKeyed extends ILine {
    /** Selects the whole-body support fit at contact boundaries and keys. */
    type: "keyed";

    /** Foot contact windows on a stationary beam or line. */
    contacts: readonly IContact[];

    /** Preferred body poses at named phases, in order. */
    keys: readonly IAutoMovieMotionHumanBase.ISupportKey<string>[];
  }

  /** One foot contact in the beam or line's material frame. */
  export interface IContact
    extends Omit<
      IAutoMovieMotionHumanBase.ISupportContact<string>,
      "effector" | "target" | "kind" | "friction"
    > {
    /** The foot and the sole point that bears. */
    effector: Extract<IAutoMovieMotionHumanBase.ISupportEffector, { type: "foot" }>;

    /** Bearing point, with +Y the surface normal. */
    target: IAutoMovieRigidTransform;
  }

  /**
   * Walk or correct the stance on a prepared narrow support (`balanceWalk`).
   *
   * Stage the entry feet on the support. Author each footprint on its usable
   * span, including the height at each contact on a line staged with sag.
   * For walking, place alternate footprints along the line and time each
   * swing after the other foot has landed. The first landing is decisive.
   * The upper body keeps its entry pose, including both grips on a held pole.
   *
   * For a keyed correction, keep at least one foot contact open throughout.
   * The fit follows the preferred body poses at the keys and interpolates the
   * fitted joints between them. Author the weight shift in the keys.
   *
   * Finish with a planted stance. Terminal cuts into another balance walk
   * retain the stance foot and, when specified, the pole grip. The template
   * passes the authored phases through the shared clock without a new draw.
   *
   * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC8960253/
   * @param context The occurrence with support, footholds and phase cues.
   * @returns Prepared body tracks, contacts, phase cues and footfall events,
   *   or `base` findings for an unplanted entry foot
   *   in footwork. `parameter` for invalid phases, swing order, clearance,
   *   hip depths or keyed contact windows. `reach` for infeasible placements.
   *   `affordance` for a pole missing from either entry hand.
   * @mechanics delegated
   */
  export function lineWalk(
    context: IAutoMovieMotionHumanActionContext<Params>,
  ): ReturnType<typeof prepareAuthoredBalanceWalk> {
    return prepareAuthoredBalanceWalk(context);
  }
}
