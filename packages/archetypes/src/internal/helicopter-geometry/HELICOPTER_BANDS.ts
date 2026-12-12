import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeHelicopter } from "../../vehicles/AutoMovieArchetypeHelicopter";

/** EASA's type-certificate data sheet for the R44, section 2, model R44 II. */
const EASA: string =
  "EASA TCDS EASA.IM.R.121, issue 07, 8 January 2025, section 2: R44 II (https://www.easa.europa.eu/en/downloads/7929/en)";

/** Robinson's own specification sheet for the R44 Raven II. */
const ROBINSON: string =
  "Robinson Helicopter Company, R44 Raven II specifications (https://www.robinsonheli.com/helicopters/r44-raven-ii-clipper-ii)";

/**
 * The Robinson R44 II's length, hull width, height and rotor diameters, fixed
 * by its type, and its mass from the empty weight to the maximum.
 */
export const HELICOPTER_BANDS: Readonly<
  Record<AutoMovieArchetypeHelicopter.Dimension, IAutoMovieArchetypeBand>
> = {
  length: AutoMovieArchetypeBand.metres(11.66, 11.66, `${EASA}: 4.1 length 11.66 m`),
  width: AutoMovieArchetypeBand.metres(1.28, 1.28, `${EASA}: 4.1 width hull 1.28 m`),
  height: AutoMovieArchetypeBand.metres(3.28, 3.28, `${EASA}: 4.1 height 3.28 m`),
  rotor: AutoMovieArchetypeBand.metres(
    10.06,
    10.06,
    `${EASA}: 4.2 main rotor diameter 10.06 m`,
  ),
  tailRotor: AutoMovieArchetypeBand.metres(
    1.47,
    1.47,
    `${EASA}: 4.3 tail rotor diameter 1.47 m`,
  ),
  mass: AutoMovieArchetypeBand.of(
    "kg",
    683,
    1134,
    `${ROBINSON}: approximate empty weight 1505 lb (683 kg); ${EASA}: 12. maximum mass 1 134 kg`,
  ),
};
