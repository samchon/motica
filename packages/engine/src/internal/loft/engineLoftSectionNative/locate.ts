import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieViewConic } from "@automovie/interface";

import { AutoMovieEngineViewConic } from "../../../geometry/AutoMovieEngineViewConic";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Read the ray of a conic curve at a raw phase. */
export function locate(
  geometry: IAutoMovieViewConic.ICurve,
  phi: number,
): IAutoMovieResult<IAutoMovieViewConic.IRay, IAutoMovieGeometryError, null> {
  const ray: IAutoMovieViewConic.IRay | null = AutoMovieEngineViewConic.read(
    geometry,
    phi,
  );
  return ray === null
    ? refuseGeometry("surface", "The native source has no admitted phase reading.", { path: "$input.phase", value: phi })
    : { success: true, value: ray };
}
