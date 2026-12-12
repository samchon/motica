import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeBird } from "../../animals/AutoMovieArchetypeBird";

/**
 * The rock pigeon's (Columba livia) length, wingspan and mass for both sexes,
 * as the Cornell Lab of Ornithology lists them.
 */
export const BIRD_BANDS: Readonly<
  Record<AutoMovieArchetypeBird.Dimension, IAutoMovieArchetypeBand>
> = {
  length: AutoMovieArchetypeBand.metres(
    0.3,
    0.36,
    "Cornell Lab of Ornithology, All About Birds, Rock Pigeon: length 11.8 to 14.2 in (30 to 36 cm), both sexes (https://www.allaboutbirds.org/guide/Rock_Pigeon/id)",
  ),
  span: AutoMovieArchetypeBand.metres(
    0.5,
    0.67,
    "Cornell Lab of Ornithology, All About Birds, Rock Pigeon: wingspan 19.7 to 26.4 in (50 to 67 cm), both sexes (https://www.allaboutbirds.org/guide/Rock_Pigeon/id)",
  ),
  mass: AutoMovieArchetypeBand.of(
    "kg",
    0.265,
    0.38,
    "Cornell Lab of Ornithology, All About Birds, Rock Pigeon: weight 9.3 to 13.4 oz (265 to 380 g), both sexes (https://www.allaboutbirds.org/guide/Rock_Pigeon/id)",
  ),
};
