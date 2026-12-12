import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeShrub } from "../../nature/AutoMovieArchetypeShrub";

/** NC State Extension's Plant Toolbox entry for common boxwood. */
const NC_STATE: string =
  "NC State Extension Gardener Plant Toolbox, Buxus sempervirens (https://plants.ces.ncsu.edu/plants/buxus-sempervirens/)";

/** A common boxwood's (Buxus sempervirens) height, width and mass. */
export const SHRUB_BANDS: Readonly<
  Record<AutoMovieArchetypeShrub.Dimension, IAutoMovieArchetypeBand>
> = {
  height: AutoMovieArchetypeBand.metres(1.524, 6.096, `${NC_STATE}: height 5 ft to 20 ft`),
  width: AutoMovieArchetypeBand.metres(1.524, 4.572, `${NC_STATE}: width 5 ft to 15 ft`),
  mass: AutoMovieArchetypeBand.of(
    "kg",
    0.06,
    14.74,
    "De Cáceres et al. (2019), Annals of Forest Science 76:87, Table 5 (doi:10.1007/s13595-019-0873-4): dry aboveground biomass 0.06 to 14.74 kg in 50 common boxwoods",
  ),
};
