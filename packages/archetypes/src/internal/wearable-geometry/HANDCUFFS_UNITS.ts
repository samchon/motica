import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeHandcuffs } from "../../props/AutoMovieArchetypeHandcuffs";

/** Each dimension's unit, which its band and any model's figure share. */
export const HANDCUFFS_UNITS: Readonly<
  Record<
    AutoMovieArchetypeHandcuffs.Dimension,
    AutoMovieArchetypeDrawSession.Unit
  >
> = {
  perimeter: "m",
  chain: "m",
  length: "m",
  mass: "kg",
};
