import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A water surface of waves stated one by one. */
export interface IAutoMovieWaterSurfaceGerstner {
  /** Selects stated waves. */
  type: "gerstner";

  /** The still surface's height, world metres. */
  level: number;

  /** The waves, at least one. */
  waves: readonly IAutoMovieWaterSurfaceGerstner.IWave[];
}

/** The parts of {@link IAutoMovieWaterSurfaceGerstner}. */
export namespace IAutoMovieWaterSurfaceGerstner {
  /** One wave. */
  export interface IWave {
    /**
     * Crest over rest, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    amplitude: number;

    /**
     * Crest to crest, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;

    /** The way it runs; `y` is not read. */
    direction: IAutoMovieVector3;

    /** How pointed its crest is, 0 for a sine to 1 for a cusp. */
    steepness: number;

    /** Its phase at the world origin at second 0, degrees; 0 when absent. */
    phase?: number;
  }
}
