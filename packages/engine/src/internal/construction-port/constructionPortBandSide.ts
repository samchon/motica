import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ConstructionPortBandV2 } from "./ConstructionPortBandV2";
import type { IConstructionPortBandCurve2 } from "./IConstructionPortBandCurve2";
import type { IConstructionPortBandJet2 } from "./IConstructionPortBandJet2";
import { constructionPortBandAdd } from "./constructionPortBandAdd";
import { constructionPortBandScale } from "./constructionPortBandScale";

/**
 * Read a side `sum kappa F(x(c) + lambda t m(c))` with its `(t, c)` 2-jet.
 *
 * The 2-jet is the chain rule on the surface's own 2-jet at each node.
 */
export function constructionPortBandSide(
  surface: IAutoMovieSolidSurface,
  x: IConstructionPortBandCurve2,
  m: IConstructionPortBandCurve2,
  t: number,
  nodes: readonly (readonly [number, number])[],
): IAutoMovieResult<IConstructionPortBandJet2, IAutoMovieGeometryError, null> {
  let out: IConstructionPortBandJet2 = {
    p: [0, 0, 0],
    s: [0, 0, 0],
    v: [0, 0, 0],
    ss: [0, 0, 0],
    sv: [0, 0, 0],
    vv: [0, 0, 0],
  };
  for (const [lambda, kappa] of nodes) {
    const qt: ConstructionPortBandV2 = [lambda * m.p[0], lambda * m.p[1]];
    const qc: ConstructionPortBandV2 = [
      x.d1[0] + lambda * t * m.d1[0],
      x.d1[1] + lambda * t * m.d1[1],
    ];
    const qtc: ConstructionPortBandV2 = [lambda * m.d1[0], lambda * m.d1[1]];
    const qcc: ConstructionPortBandV2 = [
      x.d2[0] + lambda * t * m.d2[0],
      x.d2[1] + lambda * t * m.d2[1],
    ];
    const sample = surface.jet(
      x.p[0] + lambda * t * m.p[0],
      x.p[1] + lambda * t * m.p[1],
    );
    if (!sample.success) return sample;
    const j = sample.value;
    /** Push a chart vector through the surface's first derivatives. */
    function J(a: ConstructionPortBandV2): AutoMovieVector3Tuple {
      return AutoMovieEngineSolidVector.combine([
        [a[0], j.u],
        [a[1], j.v],
      ]);
    }
    /** Read the surface's second derivative along chart vectors `a`, `b`. */
    function H(a: ConstructionPortBandV2, b: ConstructionPortBandV2): AutoMovieVector3Tuple {
      return AutoMovieEngineSolidVector.combine([
        [a[0] * b[0], j.uu],
        [a[0] * b[1] + a[1] * b[0], j.uv],
        [a[1] * b[1], j.vv],
      ]);
    }
    out = constructionPortBandAdd(out, {
      p: constructionPortBandScale(j.p, kappa),
      s: constructionPortBandScale(J(qt), kappa),
      v: constructionPortBandScale(J(qc), kappa),
      ss: constructionPortBandScale(H(qt, qt), kappa),
      sv: constructionPortBandScale(
        AutoMovieEngineSolidVector.combine([
          [1, H(qt, qc)],
          [1, J(qtc)],
        ]),
        kappa,
      ),
      vv: constructionPortBandScale(
        AutoMovieEngineSolidVector.combine([
          [1, H(qc, qc)],
          [1, J(qcc)],
        ]),
        kappa,
      ),
    });
  }
  return { success: true, value: out };
}
