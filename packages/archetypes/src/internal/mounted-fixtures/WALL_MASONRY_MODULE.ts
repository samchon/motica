import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";

/**
 * The 16 by 8 in nominal module of an ASTM C90 concrete block, joint included
 * (https://en.wikipedia.org/wiki/Concrete_masonry_unit), metres.
 */
export const WALL_MASONRY_MODULE: Readonly<{ length: number; height: number }> = {
  length: 16 * AutoMovieArchetypeUnits.INCH,
  height: 8 * AutoMovieArchetypeUnits.INCH,
};
