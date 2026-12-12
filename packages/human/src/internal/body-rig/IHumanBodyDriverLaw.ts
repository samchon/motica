import type { HumanBodySegmentName } from "./HumanBodySegmentName";

/**
 * A pose-space driver of body helpers, on the left side; the right side is
 * its mirror image. The driver reads the swing of its segment's bone from
 * rest and interpolates its examples' helper articulations by RigLogic's
 * radial basis.
 */
export interface IHumanBodyDriverLaw {
  /** The driver's name without its side prefix, such as `UpperArm`. */
  name: string;

  /** The MetaHuman RBF solver the law measures, left side. */
  metahuman: string;

  /** The segment whose bone drives. */
  segment: HumanBodySegmentName;

  /** RigLogic's kernel radius `r`, degrees; the kernel is `exp(-d / r^2)`. */
  radius: number;

  /** The examples, the rest pose first. */
  poses: readonly IHumanBodyDriverLaw.IPose[];
}
export namespace IHumanBodyDriverLaw {
  /** One example of a driver. */
  export interface IPose {
    /** The MetaHuman pose the example measures. */
    metahuman: string;

    /**
     * The bone's direction at the example in its segment's rest terms
     * (along, anterior, outward); `[1, 0, 0]` at rest.
     */
    direction: readonly [number, number, number];

    /** What the example adds to each helper it moves. */
    helpers: readonly IHelper[];
  }

  /** One helper's articulation at an example. */
  export interface IHelper {
    /** The helper's name without its side prefix. */
    helper: string;

    /**
     * The slide of the helper's origin in the driver segment's rest terms:
     * along over the segment's length, anterior and outward over the
     * helper's radial offset (over the segment's length for a helper on the
     * axis).
     */
    slide: readonly [number, number, number];

    /** The turn, a rotation vector in the driver segment's rest terms, degrees. */
    turn: readonly [number, number, number];

    /** The scale's departure from one on the helper's own X, Y and Z axes. */
    scale: readonly [number, number, number];
  }
}
