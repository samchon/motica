import type { IAutoMovieHumanHeadNeckCurves } from "./IAutoMovieHumanHeadNeckCurves";

/**
 * Four horizontal support extents supplied to the lower-neck radius constraint
 * in calibration millimetres. Runtime construction and admission remain with
 * AutoMovieHumanHeadNeckBase in Human.
 */
export namespace IAutoMovieHumanHeadNeckBase {
  /** Realized contours and measurements of the selected positive-radius family. */
  export type IOutput = Pick<
    IAutoMovieHumanHeadNeckCurves.IOutput,
    | "radius"
    | "centre"
    | "height"
    | "baseClock"
    | "baseRadius"
    | "measured"
    | "baseLandmarkPolygon"
  >;
}
