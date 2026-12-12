import type {
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
} from "@automovie/interface";

import type { IPhysicalContactBindingRowsShapeSelector } from "./IPhysicalContactBindingRowsShapeSelector";

/**
 * Admission owns selector validity; the call-local fitter borrows declared
 * geometry.
 */
export function shapePhysicalContactBindingRows(
  profile: IAutoMoviePhysicalProfile | undefined,
  selector: IPhysicalContactBindingRowsShapeSelector,
): IAutoMoviePhysicalShape | undefined {
  return profile?.segments
    .find(
      (segment: IAutoMoviePhysicalSegment): boolean =>
        segment.bone === selector.bone,
    )
    ?.shapes.find(
      (candidate: IAutoMoviePhysicalShape): boolean =>
        candidate.id === selector.shape,
    );
}
