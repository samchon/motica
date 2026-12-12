import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Seed-derived per-instance visual and semantic variation. */
export interface IAutoMovieInstanceVariation {
  /** Inclusive uniform scale range, both strictly above zero. */
  scale: IAutoMovieInstanceVariation.IScale;

  /** Optional independent scale ranges per local axis. */
  scale3?: IAutoMovieInstanceVariation.IScale3;

  /** Optional seeded XYZ Euler offsets in degrees, applied after facing. */
  rotationDeg?: IAutoMovieInstanceVariation.IRotationDeg;

  /**
   * Seeded visibility probability in [0, 1]; omission keeps every procedural
   * slot visible.
   *
   * @minimum 0
   * @maximum 1
   */
  visibleProbability?: number;

  /**
   * Non-empty exact `#RRGGBB` sRGB swatches applied per instance; the viewer
   * decodes them with `srgbHexToLinearColor`, as it does model palettes.
   * `IAutoMovieColor` instead stores linear components and a derived hex label,
   * so use the same conversion when moving a swatch into that contract.
   *
   * @minItems 1
   */
  palette: string[];

  /** Named bounded numeric traits regenerated from seed and slot. */
  traits: Array<IAutoMovieInstanceVariation.ITrait>;
}

/** Named shapes of `IAutoMovieInstanceVariation`. */
export namespace IAutoMovieInstanceVariation {
  /** The `scale` of `IAutoMovieInstanceVariation`. */
  export interface IScale {
    /**
     * Positive lower endpoint.
     *
     * @exclusiveMinimum 0
     */
    min: number;

    /**
     * Positive upper endpoint, at least min.
     *
     * @exclusiveMinimum 0
     */
    max: number;
  }

  /** The `scale3` of `IAutoMovieInstanceVariation`. */
  export interface IScale3 {
    /** Positive lower endpoint on each local axis. */
    min: IAutoMovieVector3;

    /** Upper endpoint on each local axis, at least its corresponding minimum. */
    max: IAutoMovieVector3;
  }

  /** The `x` of `rotationDeg` of `IAutoMovieInstanceVariation`. */
  export interface IRotationDegX {
    /** Lower endpoint. */
    min: number;

    /** Upper endpoint, at least min. */
    max: number;
  }

  /** The `y` of `rotationDeg` of `IAutoMovieInstanceVariation`. */
  export interface IRotationDegY {
    /** Lower endpoint. */
    min: number;

    /** Upper endpoint, at least min. */
    max: number;
  }

  /** The `z` of `rotationDeg` of `IAutoMovieInstanceVariation`. */
  export interface IRotationDegZ {
    /** Lower endpoint. */
    min: number;

    /** Upper endpoint, at least min. */
    max: number;
  }

  /** The `traits` of `IAutoMovieInstanceVariation`. */
  export interface ITrait {
    /** Stable trait name unique in this set. */
    name: string;

    /** Inclusive minimum. */
    min: number;

    /** Inclusive maximum. */
    max: number;
  }

  /** The `rotationDeg` of `IAutoMovieInstanceVariation`. */
  export interface IRotationDeg {
    /** Inclusive finite X-axis rotation range in degrees. */
    x: IAutoMovieInstanceVariation.IRotationDegX;

    /** Inclusive finite Y-axis rotation range in degrees. */
    y: IAutoMovieInstanceVariation.IRotationDegY;

    /** Inclusive finite Z-axis rotation range in degrees. */
    z: IAutoMovieInstanceVariation.IRotationDegZ;
  }
}
