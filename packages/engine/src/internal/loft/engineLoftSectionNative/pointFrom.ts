import type {
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
  IAutoMovieViewConic,
} from "@automovie/interface";

import { AutoMovieEngineViewConic } from "../../../geometry/AutoMovieEngineViewConic";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { cartesian } from "./cartesian";

/** Prepare the point reader of prepared conic geometry. */
export function pointFrom(
  geometry: IAutoMovieViewConic.ICurve,
): IAutoMovieLoftSectionNative.Reader<AutoMovieVector2Tuple> {
  if (geometry.failure !== null) {
    const failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> =
      refuseGeometry("surface", `Native value source: ${geometry.failure}`);
    return (): IAutoMovieResult<AutoMovieVector2Tuple, IAutoMovieGeometryError, null> => failure;
  }
  return (phi: number): IAutoMovieResult<AutoMovieVector2Tuple, IAutoMovieGeometryError, null> => {
    const ray: Pick<IAutoMovieViewConic.IRay, "point" | "quarter"> | null =
      AutoMovieEngineViewConic.point(geometry, phi);
    if (ray === null)
      return refuseGeometry(
        "surface",
        "The native source has no admitted phase reading.",
        { path: "$input.phase", value: phi },
      );
    const p: [number, number] = cartesian(ray);
    const size: number = Math.hypot(p[0], p[1]);
    if (size <= 0)
      return refuseGeometry(
        "surface",
        "The native primal point has no positive norm.",
        { path: "$input.point", value: p },
      );
    return { success: true, value: p };
  };
}
