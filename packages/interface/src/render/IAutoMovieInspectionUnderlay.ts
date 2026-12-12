import type { IAutoMovieInspectionGrid } from "./IAutoMovieInspectionGrid";
import type { IAutoMovieInspectionUnderlayCorners } from "./IAutoMovieInspectionUnderlayCorners";
import type { IAutoMovieInspectionUnderlayPins } from "./IAutoMovieInspectionUnderlayPins";

/**
 * A reference image, such as a storyboard, plan or photo, an inspection picture
 * lays flat on the stage floor at a stated placement.
 *
 * The image is a reference the subject supplies by `name`. Its placement takes
 * one of two forms, both read in the top view with x to the right and z down,
 * which keeps the image's own handedness:
 *
 * - `corners` names the floor points under the image's top-left and bottom-right
 *   corners, an axis-aligned rectangle that must keep the image's own aspect
 *   ratio;
 * - `pins` pairs two pixels of the image with the floor points they show, such as
 *   the two ends of a scale bar or two door jambs, which fix its scale and
 *   turn.
 *
 * It is an inspection picture's reference only and never part of a delivered
 * frame.
 */
export type IAutoMovieInspectionUnderlay =
  | IAutoMovieInspectionUnderlayCorners
  | IAutoMovieInspectionUnderlayPins;

/** Named shapes of `IAutoMovieInspectionUnderlay`. */
export namespace IAutoMovieInspectionUnderlay {
  /** What every placement form holds. */
  export interface IBase {
    /** Name of the reference image among those the subject supplies. */
    name: string;

    /** World height of the floor the image lies on, metres. */
    y: number;

    /**
     * Opacity of the image over the floor, in (0, 1].
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    opacity: number;
  }

  /** One image pixel and the floor point it shows. */
  export interface IPin {
    /** The pixel, counted from the image's top-left corner. */
    pixel: IPixel;

    /** The world floor point under that pixel, metres. */
    floor: IAutoMovieInspectionGrid.IFloorPoint;
  }

  /** A position in an image, pixels from its top-left corner. */
  export interface IPixel {
    /** Pixels to the right of the left edge. */
    u: number;

    /** Pixels down from the top edge. */
    v: number;
  }
}
