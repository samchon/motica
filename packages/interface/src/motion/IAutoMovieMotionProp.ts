import type { IAutoMovieEntity } from "../entity/IAutoMovieEntity";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionProfile } from "./IAutoMovieMotionProfile";

/**
 * Data contracts of the prop laws (`AutoMovieMotionProp`): an entity's own
 * joint movements over film seconds, such as a door swinging shut on its
 * closer, a lid lifted, a trebuchet's arm released or a cannon's recoil.
 *
 * Each track carries one one-degree-of-freedom joint from one value to another
 * on a closed profile (`IAutoMovieMotionProfile`); tracks of one joint follow
 * each other in time, each beginning where the one before it ended.
 */
export namespace IAutoMovieMotionProp {
  /** An entity whose joints move by themselves. */
  export interface IArticulateProps<Link extends string = string> {
    /** The entity. */
    entity: IAutoMovieEntity<Link>;

    /** Its world placement, held throughout. */
    placement: IAutoMovieRigidTransform;

    /** The joints' tracks; tracks of one link in film-second order. */
    tracks: ITrack<Link>[];
  }

  /** One joint's move. */
  export interface ITrack<Link extends string = string> {
    /** The revolute, continuous or prismatic link moved. */
    link: Link;

    /** How its value moves, in the joint's unit. */
    profile: IAutoMovieMotionProfile;

    /**
     * A value at whose first passing a carried projectile leaves the part,
     * published as the instant `launch:<link>`; none when absent or never
     * passed.
     */
    launch?: number;
  }

  /** A prop motion finding with the originating condition. */
  export interface IError<Cause extends string = string> extends IAutoMovieMotionError {
    /** Constraint reported by the motion's owner. */
    readonly cause: Cause;
  }

  /** Planned articulation or the available motion and its findings. */
  export type IArticulateResult<Link extends string = string> =
    IAutoMovieResult<IAutoMovieMotionEntityPlan<Link>, IError<"track" | "pose">>;
}
