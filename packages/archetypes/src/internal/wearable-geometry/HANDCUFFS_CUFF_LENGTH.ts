import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";

/**
 * One cuff's length along the pair at its widest, metres: the Peerless
 * 700C-6X's 12.5 in overall less its 5.5 in between the cuffs, halved
 * (`AutoMovieArchetypeHandcuffs.MODELS`).
 */
export const HANDCUFFS_CUFF_LENGTH: number =
  ((12.5 - 5.5) / 2) * AutoMovieArchetypeUnits.INCH;
