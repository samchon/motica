import type { AutoMovieArchetypeInsect } from "../../animals/AutoMovieArchetypeInsect";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";

/**
 * The worker honey bee's (Apis mellifera) body length and fresh mass.
 */
export const INSECT_BANDS: Readonly<
  Record<AutoMovieArchetypeInsect.Dimension, IAutoMovieArchetypeBand>
> = {
  length: AutoMovieArchetypeBand.metres(
    0.01,
    0.015,
    "Animal Diversity Web, Apis mellifera: sterile workers are smaller (adults 10-15 mm long) (https://animaldiversity.org/accounts/Apis_mellifera/)",
  ),
  mass: AutoMovieArchetypeBand.of(
    "kg",
    0.00008,
    0.00012,
    "80 to 120 mg, a stock worker band inside the measured fresh masses of 77.6 to 188.6 mg in Frontiers in Sustainable Food Systems 6:864741 (2022), Fig. 2 (doi:10.3389/fsufs.2022.864741)",
  ),
};
