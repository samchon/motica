import type {
  IAutoMovieResult,
  IAutoMovieMotionGround,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { footholdFind } from "../internal/motion-foothold/footholdFind";
import { footholdPrepareSlide } from "../internal/motion-foothold/footholdPrepareSlide";
import { AutoMovieEnginePhysicalProp } from "../physics/AutoMovieEnginePhysicalProp";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * Admit a sole against a terrain patch and prepare its slip.
 */
export namespace AutoMovieEngineMotionFoothold {
  /** A sole looking for a place. */
  export interface IProps {
    /** The wanted place, world metres; only `x` and `z` are read. */
    near: IAutoMovieVector3;

    /** Degrees about +Y from +Z toward +X the sole points. */
    heading: number;

    /** The sole's points in its frame, metres, +Y up, at least three. */
    sole: readonly IAutoMovieVector3[];

    /** The ground. */
    ground: IAutoMovieMotionGround;

    /** Requested relocation radius in metres. Only the requested point is evaluated. */
    radius: number;

    /** The steepest slope it stands on, degrees; 45 when absent. */
    slope?: number;

    /** Greatest vertical clearance in metres. Defaults to the film contact tolerance. */
    gap?: number;

    /** The sole's friction, dimensionless; the ground's when absent. */
    friction?: number;

    /** Occupied points, measured in plan against the sole's local Z extent. */
    taken?: readonly IAutoMovieVector3[];
  }

  /** A foothold. */
  export interface IFoothold {
    /** The sole's origin, world metres. */
    position: IAutoMovieVector3;

    /** The sole's attitude, +Y along the ground's normal. */
    rotation: IAutoMovieQuaternion;

    /** The ground's normal, unit. */
    normal: IAutoMovieVector3;

    /** The slope, degrees. */
    slope: number;

    /** Each sole point's gap to the ground, metres, negative inside. */
    gaps: number[];

    /** Plan metres moved from the wanted place. */
    moved: number;

    /** The friction the slope asks, dimensionless. */
    demand: number;

    /** Whether the demand passes the friction, so the foot slips. */
    slips: boolean;
  }

  /** A foot's slide down a slope it cannot hold. */
  export interface ISlide {
    /** The foothold that slips. */
    foothold: IFoothold;

    /** The sliding friction, dimensionless, not negative. */
    friction: number;

    /** Its velocity then, metres per second, along the ground. */
    velocity: IAutoMovieVector3;

    /**
     * Seconds until it is lifted or caught, positive.
     *
     * @exclusiveMinimum 0
     */
    duration: number;
  }

  /** Why a foothold is refused. */
  export type RefusalKind =
    | "sole"
    | "radius"
    | "normal"
    | "slope"
    | "gap"
    | "taken"
    | "search";

  /**
   * Admit the requested point as the sole's origin.
   *
   * Requires a finite upward normal and finite terrain clearances. The sole
   * keeps its plan heading. Clearances
   * are vertical and penetration is bounded by the film's rigid tolerance.
   * Unknown friction keeps the contact planted. If the point fails and
   * `radius` is positive, `search` requests an explicit alternative point.
   *
   * TOWR d6c6787aba07, `towr/include/towr/terrain/height_map.h` (BSD-3),
   * supplies the height, normal and friction queries. Ozz-animation 744eb9d,
   * `samples/foot_ik/sample_foot_ik.cc` (MIT), supplies `RaycastLegs` and
   * `ApplyAnkleAimIK` for placing at a hit and aligning to its normal.
   *
   * @param props The sole, the wanted place and the ground.
   * @returns The foothold or the failed admission condition.
   */
  export function find(
    props: IProps,
  ): IAutoMovieResult<IFoothold, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(footholdFind(props));
  }

  /**
   * Slides a foot that does not hold, until it is lifted.
   *
   * A holding foothold stays still. The reader holds either endpoint beyond
   * the window. The slide owner admits the tangential velocity and friction.
   *
   * Follows Coulomb sliding as `AutoMovieEnginePhysicalProp.slide` reads it, on
   * the plane of towr d6c6787, `height_map.h`, BSD-3.
   *
   * @param props The foothold and the slip.
   * @returns A reader of world metres by seconds since slip onset, or a refusal.
   */
  export function prepareSlide(
    props: ISlide,
  ): IAutoMovieResult<
    (t: number) => IAutoMovieVector3,
    IAutoMovieEngineKernelError<AutoMovieEnginePhysicalProp.RefusalKind | "duration">,
    null
  > {
    return admitKernelResult(footholdPrepareSlide(props));
  }
}
