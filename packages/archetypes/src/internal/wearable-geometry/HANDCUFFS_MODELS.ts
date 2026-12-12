import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeHandcuffs } from "../../props/AutoMovieArchetypeHandcuffs";
import { HANDCUFFS_CUFF_LENGTH } from "./HANDCUFFS_CUFF_LENGTH";

/**
 * Each read Peerless model's chain between the lock boxes, metres, and its
 * mass, kilograms: the listed overall length less both cuffs at their widest
 * (`AutoMovieArchetypeHandcuffs.MODELS`).
 */
export const HANDCUFFS_MODELS: Readonly<
  Record<
    AutoMovieArchetypeHandcuffs.Model,
    Readonly<Record<"chain" | "mass", number>>
  >
> = {
  "700C": {
    chain: 9.3 * AutoMovieArchetypeUnits.INCH - 2 * HANDCUFFS_CUFF_LENGTH,
    mass: 10 * AutoMovieArchetypeUnits.OUNCE,
  },
  "700C-6X": {
    chain: 5.5 * AutoMovieArchetypeUnits.INCH,
    mass: 10.5 * AutoMovieArchetypeUnits.OUNCE,
  },
};
