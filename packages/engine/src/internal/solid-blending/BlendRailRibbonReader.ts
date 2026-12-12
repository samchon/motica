import type { AutoMovieEngineConstructionPortBand as PortBand } from "../../geometry/AutoMovieEngineConstructionPortBand";

export type BlendRailRibbonReader = (
  s: number,
  c: number,
) => ReturnType<typeof PortBand.extendKeptSide>;
