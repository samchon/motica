import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeSnake } from "../../animals/AutoMovieArchetypeSnake";

/** The adult corn snake's (Pantherophis guttatus) total length. */
export const SNAKE_BANDS: Readonly<
  Record<AutoMovieArchetypeSnake.DrawnDimension, IAutoMovieArchetypeBand>
> = {
  length: AutoMovieArchetypeBand.metres(
    0.76,
    1.22,
    "Florida Museum of Natural History, Florida Snake ID, Red Cornsnake: most adults 30 to 48 in (76 to 122 cm) in total length (https://www.floridamuseum.ufl.edu/florida-snake-id/snake/red-cornsnake/)",
  ),
};
