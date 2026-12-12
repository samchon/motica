import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { QuadrupedPosePlanRotation as quadrupedPosePlanRotation } from "../internal/quadruped-placement/QuadrupedPosePlanRotation";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/**
 * Specifies authored timings, support goals and samples for a sternal-rest
 * cycle.
 */
export namespace AutoMovieArchetypeQuadrupedRestPlan {
  /**
   * Movement interval within one transition, with 0 ≤ start share < end share ≤
   * 1.
   */
  export interface IWindow {
    /** Normalized share where motion begins. */
    readonly startShare: number;

    /** Normalized share where motion reaches its authored end. */
    readonly endShare: number;
  }

  /** Authored carriage of the third and fourth bars in a folded limb chain. */
  export interface IFoldedDirections {
    /** Third bar angle from down toward `+Z`, in degrees from −180 to 180. */
    readonly thirdDegrees: number;

    /** Terminal bar angle from down toward `+Z`, in degrees from −180 to 180. */
    readonly fourthDegrees: number;

    /** Optional lifted transfer to a different resting footprint. */
    readonly reposition?: IReposition;

    /**
     * Treat the angles as preferences and select a joint-limited floor
     * support. Its chosen rest footprint is held through the hold. During the
     * transfer the terminal may move along the sagittal plane.
     */
    readonly support?: "projected";
  }

  /** The spatial transfer made during the named fore or hind movement window. */
  export interface IReposition {
    /** Resting terminal offset from the standing footprint along model `+Z`, metres. */
    readonly distance: number;

    /**
     * Positive peak clearance above the terminal's supported height, metres.
     *
     * @exclusiveMinimum 0
     */
    readonly lift: number;
  }

  /**
   * Local flexion, abduction and twist in degrees. Null is neutral on each
   * axis.
   */
  export type Rotation = quadrupedPosePlanRotation;

  /**
   * Authors the full stand, lower, hold and rise cycle. Feet keep their
   * standing footprints unless that pair provides a lifted transfer or
   * selects projected support.
   *
   * Supply the floor, three durations, trunk pitch, fore and hind fold
   * settings, normalized movement windows and complete carriers. The tail
   * keeps its carriage on the hindquarters and drapes over the floor where the
   * floor reaches it, as on the ground of a ride.
   */
  export interface IParams {
    /** Horizontal floor position on the model's `+Y` axis, in metres. */
    floorY: number;

    /**
     * Positive standing-to-belly transition time in seconds.
     *
     * @exclusiveMinimum 0
     */
    loweringSeconds: number;

    /**
     * Nonnegative duration in seconds for the belly-supported hold.
     *
     * @minimum 0
     */
    restingSeconds: number;

    /**
     * Positive belly-to-standing transition time in seconds.
     *
     * @exclusiveMinimum 0
     */
    risingSeconds: number;

    /**
     * Rest angle about model `+X`, with absolute value below 90°. Positive
     * raises the rear.
     *
     * @exclusiveMinimum -90
     * @exclusiveMaximum 90
     */
    restPitch: number;

    /** Third and fourth bar directions shared by each fore or hind limb pair. */
    folded: Readonly<Record<"fore" | "hind", IFoldedDirections>>;

    /**
     * Body and distal-pair movement intervals within the rise. Lowering
     * reverses them.
     */
    windows: Readonly<Record<"body" | "fore" | "hind", IWindow>>;

    /**
     * Explicit carrier bone for each part at its place, none for a bone part
     * or the part-skinned coat; ears and tack included.
     */
    parts: readonly (AutoMovieArchetypeQuadrupedBody.Bone | undefined)[];

    /** Explicit carrier bone for each source contact at its place. */
    contacts: readonly AutoMovieArchetypeQuadrupedBody.Bone[];
  }

  /**
   * Describes one independently evaluated moment of the supported pose.
   *
   * Read the posed model and local joint angles alongside its floor and foot
   * geometry at the requested time.
   */
  export interface ISample<Id extends string, Dimension extends string> {
    /** Identifies this pose as the `sternal` rest law. */
    kind: "sternal";

    /** New model with the posed links, attachments and source contacts. */
    animal: AutoMovieArchetype<Id, Dimension>;

    /**
     * Current local degree rotations, each at its bone's place in
     * `AutoMovieArchetypeQuadrupedSkeleton.BONES`.
     */
    joints: readonly (Rotation | undefined)[];

    /** Rigid model-space pose of the whole rig, in metres and unit scale. */
    root: IAutoMovieTransform;

    /**
     * Four terminal cap centres at their posed positions, in model metres.
     */
    feet: ReadonlyMap<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>;

    /** Lowest posed part surface height minus the floor height, in metres. */
    floorClearance: number;

    /**
     * Whether the trunk contacts the floor at this sample within solver
     * roundoff.
     */
    bellySupported: boolean;

    /**
     * Clock label `lowering`, `resting`, `rising` or `standing`. Boundaries use
     * the later label.
     */
    phase: "lowering" | "resting" | "rising" | "standing";
  }

  /**
   * A complete sternal-rest plan evaluated directly from time.
   *
   * Use its duration and events for sequencing. Samples do not depend on
   * playback rate or previously requested seconds.
   */
  export interface IClip<Id extends string, Dimension extends string> {
    /** Sum of the three authored durations, in seconds. */
    readonly duration: number;

    /**
     * Seconds of first belly support, start of rise, end of belly support and
     * completion of the standing posture.
     */
    readonly events: Readonly<IClipEvents>;

    /**
     * Evaluates the supported pose at a time within the clip.
     *
     * @param t Time in seconds from the cycle's start, including both
     *   ends.
     * @returns A new pose sample and its support measurements.
     * @throws {RangeError} For an out-of-range time, or, on the way down or
     *   up, unattainable foot goals, a joint turned past its anatomical range
     *   or below-floor geometry; the plan has already refused a resting pose
     *   with any of them.
     */
    sample(t: number): ISample<Id, Dimension>;
  }

  /** The `events` of `IClip`. */
  export interface IClipEvents {
    /** When the belly first bears, seconds. */
    bellyOn: number;

    /** When the rise starts, seconds. */
    riseStart: number;

    /** When belly support ends, seconds. */
    bellyOff: number;

    /** When the standing posture completes, seconds. */
    standing: number;
  }
}
