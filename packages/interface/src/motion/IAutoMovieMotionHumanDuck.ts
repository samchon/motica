import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";

/** Contracts of passing the head and trunk under an edge (`AutoMovieMotionHumanDuck`). */
export namespace IAutoMovieMotionHumanDuck {
  /** The duck one posture needs under an edge. */
  export interface IDepth {
    /** The posture. */
    posture: IAutoMovieMotionHumanPosture;
    /**
     * The edge passed under, as a world frame: its origin on the underside,
     * its +Y the underside's outward normal (down, toward the head), its +X
     * along the edge. The head stays on the +Y side of the underside's plane.
     */
    edge: IAutoMovieRigidTransform;
    /** The clearance kept below the edge, metres (the defaults key `duck.margin`). */
    margin: number;
  }

  /** A solved duck. */
  export interface IDuck {
    /**
     * The bow's share of the bowing joints' remaining flexion, 0 to 1.
     *
     * @minimum 0
     * @maximum 1
     */
    share: number;
    /** The pelvis drop, metres; 0 while the bow alone passes. */
    drop: number;
  }

  /**
   * An edge passed under over a window: a lintel, a car's roof rail, a branch.
   *
   * @template Instant The instants the phases name.
   */
  export interface IUnder<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * The edge's frame, read at every second (a car that rolls carries its
     * rail): origin on the underside, +Y pointing down from it, +X along the
     * edge.
     */
    edge: IAutoMovieMotionFrameTarget;

    /** The instant the root starts under the edge. */
    start: Instant;

    /** The instant it is clear on the far side. */
    end: Instant;

    /** The clearance kept below the edge, metres; the defaults key `duck.margin` when absent. */
    margin?: number;

    /**
     * Seconds the duck grows and fades around each solved instant, so the head
     * goes down before it reaches the edge; the defaults key `duck.lead` when
     * absent.
     */
    lead?: number;
  }
}
