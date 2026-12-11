import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import { AutoMovieEngineLoftSectionNative } from "@automovie/engine";
import type { IAutoMovieHumanHeadSectionConstraints } from "@automovie/interface";

/**
 * Radius of the engine-owned original section; no validity fallback changes
 * its shape. The engine reader refuses a failed section or an unread phase.
 */
export function humanHeadSectionConstraintsRadius(
  extents: IAutoMovieHumanHeadSectionConstraints.Extents,
  shoulders: IAutoMovieHumanHeadSectionConstraints.Extents,
  angle: number,
): number {
  return humanCalibratedSection(AutoMovieEngineLoftSectionNative.value({
    extents,
    shoulders,
  }))(angle);
}
