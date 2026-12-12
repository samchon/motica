import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeCord } from "../../props/AutoMovieArchetypeCord";

/** The band of each line's free dimensions, by model. */
export const CORD_BANDS: Readonly<
  Record<
    AutoMovieArchetypeCord.Model,
    Readonly<Record<AutoMovieArchetypeCord.Dimension, IAutoMovieArchetypeBand>>
  >
> = {
  rope: {
    length: AutoMovieArchetypeBand.metres(
      3,
      15,
      "an estimate: a hand-pulled fibre rope, a tug or a hauling line; no rigging sheet was read",
      true,
    ),
    diameter: AutoMovieArchetypeBand.metres(
      0.01,
      0.03,
      "an estimate: a fibre rope a hand closes round; no rigging sheet was read",
      true,
    ),
    linearMass: AutoMovieArchetypeBand.of(
      "kg/m",
      0.05,
      0.45,
      "an estimate: a three-strand fibre rope of the diameters above, about 0.65 g/cm3 over its circle; no rigging sheet was read",
      true,
    ),
  },
  lace: {
    length: AutoMovieArchetypeBand.metres(
      0.6,
      1.8,
      "an estimate: shoelaces as sold, about 24 to 72 inches; no standard was read",
      true,
    ),
    diameter: AutoMovieArchetypeBand.metres(
      0.002,
      0.005,
      "an estimate: a round or flat shoelace's thickness; no measurement was read",
      true,
    ),
    linearMass: AutoMovieArchetypeBand.of(
      "kg/m",
      0.0005,
      0.003,
      "an estimate: a braided polyester or cotton lace of the diameters above; no measurement was read",
      true,
    ),
  },
};
