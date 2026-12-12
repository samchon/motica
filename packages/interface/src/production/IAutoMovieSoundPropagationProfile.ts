/**
 * Production-selected bounded direct-path propagation model.
 *
 * The production selects every physical scalar and the cut-boundary decision;
 * the engine applies the declared bounded calculation.
 */
export interface IAutoMovieSoundPropagationProfile {
  /** Stable profile identity within the production. */
  id: string;

  /**
   * Finite strictly positive propagation speed in meters per second.
   *
   * @exclusiveMinimum 0
   */
  speedOfSoundMetersPerSecond: number;

  /** Declared distance-gain law. */
  distanceGain: IAutoMovieSoundPropagationProfile.IDistanceGain;

  /** Declared spectral treatment; `none` never masquerades as absorption. */
  spectral:
    | IAutoMovieSoundPropagationProfile.ISpectralNone
    | IAutoMovieSoundPropagationProfile.ISpectralBroadbandHighFrequencyV1;

  /** Authored edit decision when arrival lies beyond the source shot segment. */
  segmentBoundary: "carry-across-cut" | "trim-at-segment";

  /**
   * Non-empty statements of the physical assumptions this profile adopts.
   *
   * @minItems 1
   */
  assumptions: string[];
}

/** Named shapes of `IAutoMovieSoundPropagationProfile`. */
export namespace IAutoMovieSoundPropagationProfile {
  /** The `distanceGain` of `IAutoMovieSoundPropagationProfile`. */
  export interface IDistanceGain {
    /** Current bounded law, `1 / (1 + coefficient * distance^2)`. */
    kind: "softened-inverse-square-v1";

    /**
     * Finite non-negative softening coefficient in inverse square metres.
     *
     * @minimum 0
     */
    coefficient: number;
  }

  /**
   * The `kind: "none"` variant of `spectral` of
   * `IAutoMovieSoundPropagationProfile`.
   */
  export interface ISpectralNone {
    /** No spectral propagation is claimed. */
    kind: "none";
  }

  /**
   * The `kind: "broadband-high-frequency-v1"` variant of `spectral` of
   * `IAutoMovieSoundPropagationProfile`.
   */
  export interface ISpectralBroadbandHighFrequencyV1 {
    /** One bounded broadband high-frequency attenuation stage. */
    kind: "broadband-high-frequency-v1";

    /**
     * Finite non-negative high-frequency loss in dB per meter.
     *
     * @minimum 0
     */
    absorptionDbPerMeter: number;
  }
}
