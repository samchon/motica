import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanFlight } from "./IAutoMovieMotionHumanFlight";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";

/**
 * A hands-first dive from a platform or springboard into water
 * (`AutoMovieMotionHumanAerial.dive`).
 *
 * The diver stands on the platform prop, crouches and pushes off both feet
 * over `push` seconds with the velocity whose flight rises `apex` above the
 * take-off and comes down over `to` at the take-off's root height above the
 * water. From the displayed release the body turns and closes into the entry
 * shape on the measured ballistic hip path, holds that shape from `lineup`
 * seconds before the leading wrist crosses the water, and enters along the
 * same path, braking to a stop `stop` seconds after the entry with the wrists,
 * head, hips and ankles under the surface. The release, airborne shape and
 * entry phases follow Walker et al. (2017, PMID 27762669).
 *
 * Events: `takeoff`, `lined`, `waterEntry` (decisive), `end`.
 */
export namespace IAutoMovieMotionHumanPlatformDive {
  /** Parameters. */
  export interface IParams {
    /**
     * The level platform the diver stands on: a platform prop
     * (`{ kind: "prop", subject }`) or a horizontal plane at a world height.
     */
    support: IAutoMovieMotionHumanFlight.IWaterEntry["support"];

    /** The water surface's world height, metres. */
    water: number;

    /** The spot over the water the flight comes down toward, read at the start. */
    to: IAutoMovieMotionFrameTarget;

    /**
     * The root's rise above its take-off height, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    apex: number;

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

    /**
     * The hands-first entry shape: the whole body's pitch (degrees, a half turn
     * head down at 180) and its joint angles, held from the line-up through the
     * stop.
     */
    shape: Pick<IAutoMovieMotionHumanPosture, "pitch" | "joints">;

    /**
     * Seconds the entry shape is held before the leading wrist crosses the
     * water; positive and shorter than the flight after release.
     */
    lineup: number;

    /**
     * Seconds from the entry to the hips' stop under the surface; positive.
     *
     * @exclusiveMinimum 0
     */
    stop: number;
  }
}
