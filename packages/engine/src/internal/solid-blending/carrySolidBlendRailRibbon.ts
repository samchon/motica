import type { IAutoMovieSolidSurface } from "@automovie/interface";

import { extendKeptSideConstructionPortBand } from "../construction-port/extendKeptSideConstructionPortBand";
import type { ICarrySolidBlendRailAcross } from "./ICarrySolidBlendRailAcross";
import type { ICarrySolidBlendRailChart } from "./ICarrySolidBlendRailChart";
import type { BlendRailRibbonReader } from "./BlendRailRibbonReader";
import { carrySolidBlendRailInside } from "./carrySolidBlendRailInside";

/** Sweep each direction into the owner's kept chart within its domain. */
export function carrySolidBlendRailRibbon(
  surface: IAutoMovieSolidSurface,
  edge: ICarrySolidBlendRailChart,
  into: ICarrySolidBlendRailAcross,
  reach: number,
): BlendRailRibbonReader | null {
  const [low, high] = into.bounds;
  // Every reflection node lies between 0 and 1.
  if (
    !carrySolidBlendRailInside(surface, [
      edge.u.bounds[0] + reach * Math.min(0, low),
      edge.u.bounds[1] + reach * Math.max(0, high),
    ])
  )
    return null;
  return (s, c) =>
    extendKeptSideConstructionPortBand(surface, edge.at(c), into.at(c), s);
}
