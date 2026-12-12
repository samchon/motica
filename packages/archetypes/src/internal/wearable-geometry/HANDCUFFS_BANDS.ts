import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";

/**
 * The band of the closed cuff's inside perimeter: the Peerless 700C's ratchet
 * from its last notch to its first, 5.9 to 8.3 in, read at a retailer's
 * listing, so provisional.
 */
export const HANDCUFFS_BANDS: Readonly<
  Record<"perimeter", IAutoMovieArchetypeBand>
> = {
  perimeter: AutoMovieArchetypeBand.metres(
    5.9 * AutoMovieArchetypeUnits.INCH,
    8.3 * AutoMovieArchetypeUnits.INCH,
    "Peerless Model 700C inside perimeter 5.9 to 8.3 in (https://gideontactical.com/Peerless-Model-700C-Chain-Handcuffs)",
    true,
  ),
};
