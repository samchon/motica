import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

/*
 * Copy one coherent reading before a subsequent source call can reuse its
 * storage.
 */
export function gridSolidMeshCopy(
  jet: IAutoMovieSolidSurface.IJet,
): IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> {
  const vectors: AutoMovieVector3Tuple[] = [
    jet.p,
    jet.u,
    jet.v,
    jet.uu,
    jet.uv,
    jet.vv,
  ];

  const values: AutoMovieVector3Tuple[] = vectors.map(
    (value: AutoMovieVector3Tuple): AutoMovieVector3Tuple => [
      value[0],
      value[1],
      value[2],
    ],
  );
  const length: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.cross(values[1]!, values[2]!),
  );
  if (length <= 0)
    return refuseGeometry("mesh", "face grid needs regular representable chart jets; a contracted pole needs its closure owner");
  return {
    success: true,
    value: {
      p: values[0]!,
      u: values[1]!,
      v: values[2]!,
      uu: values[3]!,
      uv: values[4]!,
      vv: values[5]!,
    },
  };
}
