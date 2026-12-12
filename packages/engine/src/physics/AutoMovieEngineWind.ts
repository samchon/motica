import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "../motion/IAutoMovieEngineKernelError";
import type {
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieWind,
} from "@automovie/interface";

import { prepareBranchSway } from "../internal/wind/prepareBranchSway";
import { prepareWindField } from "../internal/wind/prepareWindField";
import { readWindElementForce } from "../internal/wind/readWindElementForce";

/** Ambient air velocity and the aerodynamic load on a surface element. */
export namespace AutoMovieEngineWind {
  /** A wind prepared once. */
  export interface IField {
    /** The air's velocity at a world point and film second, metres per second. */
    at: (point: IAutoMovieVector3, t: number) => IAutoMovieVector3;

    /** Upper bound on speed in m/s. It can be infinite for unbounded shear. */
    peak: number;
  }

  /** A surface element in the wind. */
  export interface IElement {
    /** Its area, square metres, not negative. */
    area: number;

    /** Its unit normal, world. */
    normal: IAutoMovieVector3;

    /** Its velocity, metres per second. */
    velocity: IAutoMovieVector3;

    /** The air's velocity there, metres per second. */
    air: IAutoMovieVector3;

    /** The drag coefficient, not negative. */
    drag: number;

    /** The lift coefficient, not negative. */
    lift: number;

    /** Use both faces, or only the face whose normal points into the flow. */
    twoSided: boolean;

    /** Kilograms per cubic metre; `AutoMovieEngineAir.DENSITY` when absent. */
    density?: number;
  }

  /** A tapered branch or stalk. */
  export interface IBranch {
    /** Its base, world metres. */
    base: IAutoMovieVector3;

    /** Its direction at rest, unit, world. */
    direction: IAutoMovieVector3;

    /**
     * Its length, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;

    /**
     * The radius at its base, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * The radius at its tip, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    tip: number;

    /**
     * Young's modulus, pascals, positive.
     *
     * @exclusiveMinimum 0
     */
    stiffness: number;

    /**
     * Kilograms per cubic metre, positive.
     *
     * @exclusiveMinimum 0
     */
    density: number;

    /** The leaf area it carries, square metres, not negative. */
    leaves: number;

    /**
     * The damping ratio, above 0 and under 1.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    damping: number;
  }

  /** A branch's bend at one second. */
  export interface IBend {
    /** The tip's displacement, world metres. */
    tip: IAutoMovieVector3;

    /** The turn at a ratio of the length, 0 base to 1 tip, degrees. */
    angle: (ratio: number) => number;

    /** The unit axis it turns about, world. */
    axis: IAutoMovieVector3;
  }

  /** Why a wind or branch is refused. */
  export type RefusalKind = "gusts" | "branch";

  /**
   * Prepare steady wind, optionally with the stated power-law shear.
   *
   * A positive shear exponent gives zero speed at and below world height zero;
   * zero gives uniform flow, as MuJoCo's `option.wind`. Invalid inputs refuse
   * here. Longitudinal gusts follow the Kaimal spectrum (TurbSim v2, eq. 23)
   * in sixteen logarithmic bands from L/64 to 64L, normalized to the declared
   * intensity and carried downstream by the mean flow.
   *
   * @see NREL/TP-5000-60429, Wind Resource Assessment, eq. 4-2.
   */
  export function prepare(
    wind: IAutoMovieWind,
  ): IAutoMovieResult<IField, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareWindField(wind));
  }

  /**
   * Read the aerodynamic force on a surface element in world newtons.
   *
   * Lift is zero within ten degrees of the facing normal. Drag and lift both
   * use dynamic pressure, after Bullet's `btSoftBody::addAeroForceToFace`
   * (d3afe76132fc, zlib).
   */
  export function force(element: IElement): IAutoMovieVector3 {
    return readWindElementForce(element);
  }

  /**
   * Prepare how a branch, a stalk or a blade of grass sways in a wind.
   *
   * Pose a drawn branch by `angle` along its length. For a tail or hair use
   * `AutoMovieEngineMotionSecondary`. The wind's seed is the only seed.
   *
   * A tapered cantilever uses the wind at its rest midpoint as a uniform
   * transverse load over the length. Gusts from `prepare` drive one damped
   * mode about the mean load. A custom field is read as a quasi-static load.
   *
   * Follows Habel, Kusternig and Wimmer 2009, "Physically guided animation of
   * trees", sections 4.1, 4.2 and 5.2.
   *
   * @param branch The branch.
   * @param field The wind.
   * @returns Its bend by film second, or a refusal: `branch` (axis
   *   `branch.length`, `.radius`, `.tip`, `.stiffness`, `.density`,
   *   `.leaves`, `.direction` or `.damping`) outside the model domain.
   */
  export function sway(
    branch: IBranch,
    field: IField,
  ): IAutoMovieResult<(t: number) => IBend, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareBranchSway(branch, field));
  }
}
