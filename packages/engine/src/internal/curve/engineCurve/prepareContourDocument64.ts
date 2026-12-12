import type {
  IAutoMovieContourLoft64,
  IAutoMoviePrepareContourDocument64Document,
} from "@automovie/interface";

import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import { admitContourDocument64 } from "./admitContourDocument64";

/** Prepare the section document required by a contour geometry reader. */
export function prepareContourDocument64(
  input: IAutoMovieContourLoft64,
): IAutoMoviePrepareContourDocument64Document {
  const admitted = admitContourDocument64(input);
  if (!admitted.success) throw new Error(readGeometryFailureReason(admitted));
  return admitted.value;
}
