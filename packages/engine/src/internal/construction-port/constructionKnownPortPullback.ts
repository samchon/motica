import type {
  IAutoMovieConstructionKnownPortSide,
  IAutoMovieConstructionKnownPortSource,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { ConstructionKnownPortVector } from "./ConstructionKnownPortVector";
import { constructionKnownPortChartPoint } from "./constructionKnownPortChartPoint";

/*
 * Full second-order chain rule of the actual neighboring function with its own
 * C2 map.
 */
export function constructionKnownPortPullback(
  side: IAutoMovieConstructionKnownPortSide,
  u: number,
  v: number,
): ReturnType<IAutoMovieSolidSurface["jet"]> {
  const map: IAutoMovieConstructionKnownPortSource.IJet | null = side.map.jet(
    u,
    v,
  );
  if (map === null)
    return refuseGeometry("construction",
      "A known port has unavailable actual chart total2.",
    );
  const admission = constructionKnownPortChartPoint(side.field, map.p);
  if (!admission.success) return admission;
  const source = side.field.jet(map.p[0], map.p[1]);
  if (!source.success) return source;
  const field = source.value;

  /*
   * First-order pullback preserves actual map direction and scale.
   */
  function first(a: readonly number[]): ConstructionKnownPortVector {
    return [0, 1, 2].map(
      (k: number): number => field.u[k]! * a[0]! + field.v[k]! * a[1]!,
    ) as ConstructionKnownPortVector;
  }
  /*
   * Hessian pullback includes both original mixed terms and the map Hessian.
   */
  function second(
    a: readonly number[],
    b: readonly number[],
    ab: readonly number[],
  ): ConstructionKnownPortVector {
    return [0, 1, 2].map(
      (k: number): number =>
        field.uu[k]! * a[0]! * b[0]! +
        field.uv[k]! * (a[0]! * b[1]! + a[1]! * b[0]!) +
        field.vv[k]! * a[1]! * b[1]! +
        field.u[k]! * ab[0]! +
        field.v[k]! * ab[1]!,
    ) as ConstructionKnownPortVector;
  }
  return {
    success: true,
    value: {
      p: [...field.p],
      u: first(map.u),
      v: first(map.v),
      uu: second(map.u, map.u, map.uu),
      uv: second(map.u, map.v, map.uv),
      vv: second(map.v, map.v, map.vv),
    },
  };
}
