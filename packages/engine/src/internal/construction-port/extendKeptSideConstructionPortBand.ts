import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidSurface } from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { CONSTRUCTION_PORT_BAND_REFLECTED } from "./CONSTRUCTION_PORT_BAND_REFLECTED";
import type { IConstructionPortBandCurve2 } from "./IConstructionPortBandCurve2";
import type { IConstructionPortBandJet2 } from "./IConstructionPortBandJet2";
import { constructionPortBandScale } from "./constructionPortBandScale";
import { constructionPortBandSide } from "./constructionPortBandSide";
import { constructionPortBandSigma } from "./constructionPortBandSigma";

export function extendKeptSideConstructionPortBand(
  surface: IAutoMovieSolidSurface,
  edge: IConstructionPortBandCurve2,
  direction: IConstructionPortBandCurve2,
  share: number,
): IAutoMovieResult<IConstructionPortBandJet2, IAutoMovieGeometryError, null> {
  const [f, f1, f2] = constructionPortBandSigma(share);
  const sampled = constructionPortBandSide(
    surface,
    edge,
    direction,
    f,
    CONSTRUCTION_PORT_BAND_REFLECTED,
  );
  if (!sampled.success) return sampled;
  const j = sampled.value;
  return {
    success: true,
    value: {
      p: j.p,
      s: constructionPortBandScale(j.s, f1),
      v: j.v,
      ss: AutoMovieEngineSolidVector.combine([
        [f1 * f1, j.ss],
        [f2, j.s],
      ]),
      sv: constructionPortBandScale(j.sv, f1),
      vv: j.vv,
    },
  };
}
