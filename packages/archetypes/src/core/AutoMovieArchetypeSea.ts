import type {
  IAutoMovieMotionGround,
  IAutoMovieTransform,
} from "@automovie/interface";

import { floatSeaArchetype } from "../internal/trajectory/floatSeaArchetype";
import { floatedSeaArchetype } from "../internal/trajectory/floatedSeaArchetype";
import { motionSeaArchetype } from "../internal/trajectory/motionSeaArchetype";
import { ofSeaArchetype } from "../internal/trajectory/ofSeaArchetype";
import { surfaceSeaArchetype } from "../internal/trajectory/surfaceSeaArchetype";
import type { AutoMovieArchetypeRide } from "./AutoMovieArchetypeRide";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * A seeded swell: the sea surface as a sum of sinusoids drawn from a measured
 * wave spectrum, and a water-borne ride heaving, pitching and rolling on it.
 *
 * The surface is long-crested: every component travels the one `heading`, its
 * frequencies spread over the Pierson-Moskowitz spectrum of a fully developed
 * sea of the stated significant height (WMO, Guide to Wave Analysis and
 * Forecasting, WMO-No. 702, 1998, eqs. 1.28 to 1.30, pp. 13-14), each
 * component's amplitude the spectrum's energy in its band and its phase drawn
 * from the seed. A boat on it follows the surface: it heaves with the elevation
 * under its root and pitches and rolls with the surface's slope along and
 * across it, which holds while the waves are long beside the hull. The same
 * seed and second always give the same sea.
 */
export namespace AutoMovieArchetypeSea {
  /** What a sea is drawn from. */
  export interface IOptions {
    /**
     * The significant wave height, metres: the WMO sea state code 3700's bands
     * (0 to 0.1 m calm-rippled, 0.1 to 0.5 smooth, 0.5 to 1.25 slight, 1.25 to
     * 2.5 moderate).
     */
    height: number;

    /**
     * The finite direction the waves travel, degrees about `+Y` from `+Z`;
     * drawn from the seed when absent. Full turns leave the surface unchanged.
     */
    heading?: number;

    /** The seed the phases and an absent heading are drawn from. */
    seed: number;
  }

  /** One sinusoid of the surface. */
  export interface IComponent {
    /** Its frequency, hertz. */
    frequency: number;

    /** Its wavenumber, radians per metre, from deep-water dispersion. */
    wavenumber: number;

    /** Its amplitude, metres. */
    amplitude: number;

    /** Its phase, radians. */
    phase: number;
  }

  /**
   * A sea surface: a sum of sinusoidal waves travelling one way, read for its
   * elevation and slope at any point and second.
   */
  export interface ISea {
    /** The direction the waves travel, degrees about `+Y` from `+Z`. */
    heading: number;

    /** Its sinusoids. */
    components: readonly IComponent[];

    /**
     * The greatest elevation the components can reach together, metres: the sum
     * of their amplitudes.
     */
    crest: number;

    /**
     * The greatest rise per horizontal metre they can reach together: the sum
     * of each wavenumber times its amplitude.
     */
    steepest: number;

    /**
     * The surface's elevation above still water at a point and second.
     *
     * @param x The point's `X`, metres.
     * @param z The point's `Z`, metres.
     * @param t The film second.
     * @returns The elevation, metres.
     */
    elevation(x: number, z: number, t: number): number;

    /**
     * The surface's slope at a point and second: its rise per metre along `X`
     * and along `Z`.
     *
     * @param x The point's `X`, metres.
     * @param z The point's `Z`, metres.
     * @param t The film second.
     * @returns The two slopes.
     */
    slope(x: number, z: number, t: number): ISeaSlopeResult;
  }

  /**
   * How many components a sea sums: enough that no one dominates, few enough to
   * sample every frame.
   */
  export const COMPONENTS: number = 24;

  /**
   * The spectrum's band, as multiples of its peak frequency: below half the
   * peak and above three times it, the Pierson-Moskowitz spectrum holds under a
   * thousandth of its energy per band.
   */
  export const BAND: IRelativeFrequencyBand = { minimum: 0.5, maximum: 3 };

  /** The dimensionless frequency range relative to a sea's spectral peak. */
  export interface IRelativeFrequencyBand {
    readonly minimum: number;
    readonly maximum: number;
  }

  /**
   * A sea from its significant height, heading and seed.
   *
   * @param options The significant height, the heading and the seed.
   * @returns The sea.
   * The failure reports these input findings. When the height is negative, or the
   *   height's spectrum and bounds cannot be represented by positive numbers.
   */
  export function of(options: IOptions): AutoMovieArchetype.IAdmission<ISea> {
    return ofSeaArchetype(options);
  }

  /**
   * The sea at a film second as the surface a vehicle law floats a hull on
   * (`AutoMovieMotionVehicle.drive`'s `surface`): its height under a world plan
   * position is the elevation above still water, the still water at world
   * height 0.
   *
   * @param sea The sea.
   * @param t The film second.
   * @returns The surface then.
   */
  export function surface(sea: ISea, t: number): IAutoMovieMotionGround {
    return surfaceSeaArchetype(sea, t);
  }

  /** How a floating root moves on the sea at a second. */
  export interface IMotion {
    /** The rise above still water, metres. */
    heave: number;

    /** The bow's rise, radians about the support's own `-X`. */
    pitch: number;

    /**
     * The roll applied before pitch, radians about the support's own `+Z`,
     * raising its `+X` side.
     */
    roll: number;
  }

  /**
   * How a support level on still water moves on the sea at a second: the
   * elevation under its root and the coupled pitch and roll matching the
   * surface normal.
   *
   * @param sea The sea.
   * @param placement The support's placement on still water.
   * @param t The film second.
   * @returns Its heave, pitch and roll.
   */
  export function motion(
    sea: ISea,
    placement: IAutoMovieTransform,
    t: number,
  ): IMotion {
    return motionSeaArchetype(sea, placement, t);
  }

  /**
   * Place a level support on the sampled sea tangent, without posing the
   * support's own parts.
   */
  export function floated(
    sea: ISea,
    level: IAutoMovieTransform,
    t: number,
  ): IAutoMovieTransform {
    return floatedSeaArchetype(sea, level, t);
  }

  /**
   * A ride level on still water, heaved and turned onto the sea's tangent plane
   * at each root sample.
   *
   * @param ride The ride on still water.
   * @param sea The sea.
   * @returns The ride on the sea, with the same plan, duration and instants.
   */
  export function float<Id extends string, Dimension extends string>(
    ride: AutoMovieArchetypeRide.IRide<Id, Dimension>,
    sea: ISea,
  ): AutoMovieArchetypeRide.IRide<Id, Dimension> {
    return floatSeaArchetype<Id, Dimension>(ride, sea);
  }

  /** The result of `ISea.slope`. */
  export interface ISeaSlopeResult {
    /** The surface's rise per metre along `X`. */
    x: number;

    /** The surface's rise per metre along `Z`. */
    z: number;
  }
}
