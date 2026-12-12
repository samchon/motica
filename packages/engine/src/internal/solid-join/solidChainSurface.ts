import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineLoftCapSource } from "../../geometry/AutoMovieEngineLoftCapSource";
import { AutoMovieEngineLoftJet } from "../../geometry/AutoMovieEngineLoftJet";
import { AutoMovieEngineLoftPoint } from "../../geometry/AutoMovieEngineLoftPoint";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { axis } from "../loft/engineLoftChain/axis";

export function solidChainSurface(
  chain: IAutoMovieLoftChain,
): IAutoMovieResult<IAutoMovieSolidSurface, IAutoMovieGeometryError, null> {
  if (chain.solid !== undefined) {
    const surface: IAutoMovieSolidSurface = chain.solid.surface;
    return surface.name === chain.name &&
      surface.orientation === chain.orientation
      ? { success: true, value: surface }
      : refuseGeometry("surface", "The solid surface's name or outward direction differs from its chain.");
  }
  if (!AutoMovieEngineLoftJet.carries(chain))
    return refuseGeometry("surface", "The chain does not carry an analytic surface jet.");

  // The outward sign at one regular point; a smooth closed tube keeps it
  // everywhere, since its normal never passes through zero.
  const first: number = chain.layers[0]!.y;
  const last: number = chain.layers[chain.layers.length - 1]!.y;
  const domain = AutoMovieEngineLoftCapSource.bounds(chain);
  const middle: number = (first + last) / 2;
  const middleJet = AutoMovieEngineLoftJet.at(chain, middle, 0);
  if (!middleJet.success) return middleJet;
  const j: IAutoMovieLoftSurfaceJet = middleJet.value;
  const normal: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    j.s,
    j.t,
  );
  const size: number = Math.hypot(...normal);
  if (size <= 0)
    return refuseGeometry("surface", "The chain has no regular tangent plane at its middle station.");
  let sign: 1 | -1;
  if (chain.orientation !== undefined) {
    if (chain.orientation !== 1 && chain.orientation !== -1)
      return refuseGeometry("surface", "The chain has no supported outward orientation.");
    sign = chain.orientation;
  } else {
    const centre = axis(chain, middle);
    if (!centre.success) return centre;
    const out: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(j.p, centre.value);
    const facing: number = AutoMovieEngineSolidVector.dot(normal, out);
    if (Math.abs(facing) <= 0)
      return refuseGeometry("surface", "The middle station's radial direction cannot identify the outward normal.");
    sign = facing > 0 !== (chain.mirrored === true) ? 1 : -1;
  }

  const value: IAutoMovieSolidSurface = {
    name: chain.name,
    period: 2 * Math.PI,
    domain,
    orientation: sign,
    point: (u, v) => {
      if (u < domain[0] || u > domain[1])
        return refuseGeometry("surface",
          "The requested point is outside the loft's owned original domain.",
          { path: "$input.u", value: u },
        );
      return AutoMovieEngineLoftPoint.point(chain, u, v);
    },
    jet: (u, v) => {
      if (u < domain[0] || u > domain[1])
        return refuseGeometry("surface",
          "The requested jet is outside the loft's owned original domain.",
          { path: "$input.u", value: u },
        );
      const result = AutoMovieEngineLoftJet.at(
        chain,
        u,
        v,
      );
      if (!result.success) return result;
      const q = result.value;
      return { success: true, value: { p: q.p, u: q.s, v: q.t, uu: q.ss, uv: q.st, vv: q.tt } };
    },
  };
  return { success: true, value };
}
