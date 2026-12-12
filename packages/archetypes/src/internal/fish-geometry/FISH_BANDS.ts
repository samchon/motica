import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeFish } from "../../animals/AutoMovieArchetypeFish";

/** The adult rainbow trout's (Oncorhynchus mykiss) total length. */
export const FISH_BANDS: Readonly<
  Record<AutoMovieArchetypeFish.DrawnDimension, IAutoMovieArchetypeBand>
> = {
  length: AutoMovieArchetypeBand.metres(
    0.254,
    0.381,
    "Missouri Department of Conservation, Field Guide, Rainbow Trout: total length 10 to 15 in (254 to 381 mm) (https://mdc.mo.gov/discover-nature/field-guide/rainbow-trout)",
  ),
};
