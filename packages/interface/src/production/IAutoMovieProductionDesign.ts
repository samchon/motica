import type { IAutoMovieDeliveryCrop } from "../cinematics/IAutoMovieDeliveryCrop";
import type { IAutoMovieProductionFrameRate } from "./IAutoMovieProductionFrameRate";

/** The production-wide frame format that film authoring and delivery read. */
export interface IAutoMovieProductionDesign {
  /** Deterministic frame clock and raster format. */
  frameFormat: IAutoMovieProductionDesign.IFrameFormat;
}

/** Named shapes of `IAutoMovieProductionDesign`. */
export namespace IAutoMovieProductionDesign {
  /** The `frameFormat` of `IAutoMovieProductionDesign`. */
  export interface IFrameFormat {
    /**
     * Integer pixel width from 16 through 16,384. Width times height may not
     * exceed 16,777,216 pixels, the exact-frame review capture ceiling.
     *
     * @minimum 16
     * @maximum 16384
     * @multipleOf 1
     */
    width: number;

    /**
     * Integer pixel height from 16 through 16,384. Width times height may not
     * exceed 16,777,216 pixels, the exact-frame review capture ceiling.
     *
     * @minimum 16
     * @maximum 16384
     * @multipleOf 1
     */
    height: number;

    /** Finite frames per second, strictly above zero. */
    fps: number;

    /**
     * Exact frame rate when `fps` is fractional. An integer rate may omit it
     * and reads as `fps/1`.
     */
    frameRate?: IAutoMovieProductionFrameRate;

    /** Output color space. */
    colorSpace: "srgb";

    /**
     * Optional normalized delivery-gate window projected onto the full output
     * raster. Omission and the complete `0,0,1,1` window are geometric no-ops.
     */
    crop?: IAutoMovieDeliveryCrop;
  }
}
