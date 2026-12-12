import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeGrass } from "../../nature/AutoMovieArchetypeGrass";

/** NC State Extension's Plant Toolbox entry for little bluestem. */
const NC_STATE: string =
  "NC State Extension Gardener Plant Toolbox, Schizachyrium scoparium (https://plants.ces.ncsu.edu/plants/schizachyrium-scoparium/)";

/** Native Plant Trust's Go Botany entry for little bluestem. */
const GO_BOTANY: string =
  "Native Plant Trust, Go Botany, Schizachyrium scoparium (https://gobotany.nativeplanttrust.org/species/schizachyrium/scoparium/)";

/** A little bluestem (Schizachyrium scoparium) clump's sizes and mass. */
export const GRASS_BANDS: Readonly<
  Record<AutoMovieArchetypeGrass.Dimension, IAutoMovieArchetypeBand>
> = {
  height: AutoMovieArchetypeBand.metres(0.6096, 1.2192, `${NC_STATE}: height 2 ft to 4 ft`),
  width: AutoMovieArchetypeBand.metres(0.4572, 0.9144, `${NC_STATE}: width 1 ft 6 in to 3 ft`),
  blade: AutoMovieArchetypeBand.metres(0.09, 0.45, `${GO_BOTANY}: leaf blade length 9-45 cm`),
  bladeWidth: AutoMovieArchetypeBand.metres(
    0.0015,
    0.009,
    `${GO_BOTANY}: leaf blade width 1.5-9 mm`,
  ),
  mass: AutoMovieArchetypeBand.of(
    "kg",
    0.102,
    0.387,
    "Boe (2009), Crop Science, doi:10.2135/cropsci2008.04.0208: aboveground biomass 102 to 387 g per plant across 16 little bluestem genotypes",
  ),
};
