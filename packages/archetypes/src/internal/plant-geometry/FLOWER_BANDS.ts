import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeFlower } from "../../nature/AutoMovieArchetypeFlower";

/** NC State Extension's Plant Toolbox entry for the oxeye daisy. */
const NC_STATE: string =
  "NC State Extension Gardener Plant Toolbox, Leucanthemum vulgare (https://plants.ces.ncsu.edu/plants/leucanthemum-vulgare/common-name/oxeye-daisy/)";

/** The oxeye daisy's (Leucanthemum vulgare) height, bloom, leaf and mass. */
export const FLOWER_BANDS: Readonly<
  Record<AutoMovieArchetypeFlower.Dimension, IAutoMovieArchetypeBand>
> = {
  height: AutoMovieArchetypeBand.metres(0.3048, 0.9144, `${NC_STATE}: height 1 ft to 3 ft`),
  bloom: AutoMovieArchetypeBand.metres(
    0.0254,
    0.0508,
    `${NC_STATE}: a single bloom measures 1-2 inches in diameter`,
  ),
  leaf: AutoMovieArchetypeBand.metres(0.0762, 0.1524, `${NC_STATE}: leaf length 3-6 inches`),
  mass: AutoMovieArchetypeBand.of(
    "kg",
    0.00103,
    0.00323,
    "Stutz et al. (2018), PLoS ONE 13:e0190705, S1 Data (doi:10.1371/journal.pone.0190705.s008): population records FR17-5A and ES14-11A give the envelope of dry aboveground biomass per shoot for the five plants in the height band with as many flowers as shoots",
    true,
  ),
};
