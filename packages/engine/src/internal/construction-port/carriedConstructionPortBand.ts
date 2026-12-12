import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

export function carriedConstructionPortBand(
  band: IAutoMovieSolidSurface,
  shaped: IAutoMovieSolidSurface,
  plain: IAutoMovieSolidSurface,
): IAutoMovieSolidSurface {
  return {
    ...band,
    jet: (u, c) => {
      const current = band.jet(u, c);
      if (!current.success) return current;
      const modified = shaped.jet(u, c);
      if (!modified.success) return modified;
      const original = plain.jet(u, c);
      if (!original.success) return original;
      const a = current.value;
      const b = modified.value;
      const e = original.value;
      /** Sum `x + y - z`. */
      function sum(x: AutoMovieVector3Tuple, y: AutoMovieVector3Tuple, z: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
        return AutoMovieEngineSolidVector.combine([
          [1, x],
          [1, y],
          [-1, z],
        ]);
      }
      return {
        success: true,
        value: {
          p: sum(a.p, b.p, e.p),
          u: sum(a.u, b.u, e.u),
          v: sum(a.v, b.v, e.v),
          uu: sum(a.uu, b.uu, e.uu),
          uv: sum(a.uv, b.uv, e.uv),
          vv: sum(a.vv, b.vv, e.vv),
        },
      };
    },
  };
}
