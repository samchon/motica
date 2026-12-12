import type { IAutoMovieProductionFrameRate } from "./IAutoMovieProductionFrameRate";

/**
 * Parser-observed constant-duration H.264 MP4 track, clock and picture facts;
 * delivery-profile acceptance is separate.
 */
export interface IAutoMovieProductionVideoProbe {
  /** Parsed media class. */
  kind: "video";

  /** Parsed container family. */
  container: "mp4";

  /** Parsed coded-stream family. */
  codec: "h264";

  /**
   * Encoded media duration divided by media timescale, in seconds; raw
   * presentation edits remain below.
   */
  runtimeSeconds: number;

  /** Canonical reduced rate parsed from the sample clock. */
  frameRate: IAutoMovieProductionFrameRate;

  /** Parsed major and compatible brands. */
  brands: IAutoMovieProductionVideoProbe.IBrands;

  /** Parsed coded sample-entry raster. */
  coded: IAutoMovieProductionVideoProbe.ICoded;

  /** Parsed fixed-point track display raster. */
  trackDisplay: IAutoMovieProductionVideoProbe.ITrackDisplay;

  /** Parsed fixed-point track presentation matrix. */
  trackMatrix: [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];

  /** Parsed pixel-aspect declaration. */
  pixelAspect:
    | IAutoMovieProductionVideoProbe.IPixelAspectImplicitSquare
    | IAutoMovieProductionVideoProbe.IPixelAspectExplicit;

  /** Raw movie/media clocks and edit list. */
  presentation: IAutoMovieProductionVideoProbe.IPresentation;

  /** Raw constant-sample clock and boundary facts. */
  samples: IAutoMovieProductionVideoProbe.ISamples;

  /** Container-declared and resolved picture color identity. */
  color: IAutoMovieProductionVideoProbe.IColor;
}

/** Named shapes of `IAutoMovieProductionVideoProbe`. */
export namespace IAutoMovieProductionVideoProbe {
  /** The `brands` of `IAutoMovieProductionVideoProbe`. */
  export interface IBrands {
    /** Parsed primary file-type brand. */
    major: string;

    /** Parsed compatible brands in resident order. */
    compatible: string[];
  }

  /** The `coded` of `IAutoMovieProductionVideoProbe`. */
  export interface ICoded {
    /** Coded sample-entry width in pixels. */
    width: number;

    /** Coded sample-entry height in pixels. */
    height: number;
  }

  /** The `trackDisplay` of `IAutoMovieProductionVideoProbe`. */
  export interface ITrackDisplay {
    /** Raw 16.16 fixed-point presentation width. */
    width16_16: number;

    /** Raw 16.16 fixed-point presentation height. */
    height16_16: number;
  }

  /**
   * The `kind: "implicit-square"` variant of `pixelAspect` of
   * `IAutoMovieProductionVideoProbe`.
   */
  export interface IPixelAspectImplicitSquare {
    /** No explicit pasp box; square pixels are implied. */
    kind: "implicit-square";
  }

  /**
   * The `kind: "explicit"` variant of `pixelAspect` of
   * `IAutoMovieProductionVideoProbe`.
   */
  export interface IPixelAspectExplicit {
    /** Parsed pasp declaration. */
    kind: "explicit";

    /**
     * Positive horizontal pixel-aspect term.
     *
     * @exclusiveMinimum 0
     */
    hSpacing: number;

    /**
     * Positive vertical pixel-aspect term.
     *
     * @exclusiveMinimum 0
     */
    vSpacing: number;
  }

  /** The `edits` of `presentation` of `IAutoMovieProductionVideoProbe`. */
  export interface IPresentationEdit {
    /** Presentation segment length in movie ticks. */
    segmentDuration: number;

    /** Source start in media ticks; minus one denotes an empty edit. */
    mediaTime: number;

    /**
     * Integer part of the signed fixed-point media rate.
     *
     * @multipleOf 1
     */
    mediaRateInteger: number;

    /** Fractional part of the fixed-point media rate. */
    mediaRateFraction: number;
  }

  /** The `samples` of `IAutoMovieProductionVideoProbe`. */
  export interface ISamples {
    /** Number of resident encoded picture samples. */
    count: number;

    /** Common sample duration in media ticks. */
    duration: number;

    /** Media ticks per second. */
    timescale: number;

    /** First decode timestamp in media ticks. */
    firstDts: number;

    /** Last decode timestamp in media ticks. */
    lastDts: number;

    /** First composition timestamp in media ticks. */
    firstCts: number;

    /** Last composition timestamp in media ticks. */
    lastCts: number;
  }

  /**
   * The `kind: "nclx"` variant of `container` of `color` of
   * `IAutoMovieProductionVideoProbe`.
   */
  export interface IColorContainerNclx {
    /** Parsed nclx color-description family. */
    kind: "nclx";

    /** H.273 color-primary code point. */
    primaries: number;

    /** H.273 transfer-characteristic code point. */
    transfer: number;

    /** H.273 matrix-coefficient code point. */
    matrix: number;

    /** Whether the container declares full-range samples. */
    fullRange: boolean;
  }

  /**
   * The `kind: "absent"` variant of `container` of `color` of
   * `IAutoMovieProductionVideoProbe`.
   */
  export interface IColorContainerAbsent {
    /** No nclx declaration read by the probe. */
    kind: "absent";
  }

  /**
   * The `kind: "srgb"` variant of `resolved` of `color` of
   * `IAutoMovieProductionVideoProbe`.
   */
  export interface IColorResolvedSrgb {
    /** All required sRGB code points match. */
    kind: "srgb";

    /** The matching identity came from container metadata. */
    source: "container";
  }

  /**
   * The `kind: "absent"` variant of `resolved` of `color` of
   * `IAutoMovieProductionVideoProbe`.
   */
  export interface IColorResolvedAbsent {
    /** Absent or non-matching supported sRGB identity. */
    kind: "absent";
  }

  /** The `presentation` of `IAutoMovieProductionVideoProbe`. */
  export interface IPresentation {
    /** Movie presentation ticks per second. */
    movieTimescale: number;

    /** Encoded media ticks per second. */
    mediaTimescale: number;

    /** Track presentation duration in movie ticks. */
    movieDuration: number;

    /** Encoded duration in media ticks. */
    mediaDuration: number;

    /** Parsed edits in resident order. */
    edits: Array<IAutoMovieProductionVideoProbe.IPresentationEdit>;
  }

  /** The `color` of `IAutoMovieProductionVideoProbe`. */
  export interface IColor {
    /** Observed nclx code points, or absence of a supported declaration. */
    container:
      | IAutoMovieProductionVideoProbe.IColorContainerNclx
      | IAutoMovieProductionVideoProbe.IColorContainerAbsent;

    /** Exact supported sRGB container identity, or unresolved color meaning. */
    resolved:
      | IAutoMovieProductionVideoProbe.IColorResolvedSrgb
      | IAutoMovieProductionVideoProbe.IColorResolvedAbsent;
  }
}
