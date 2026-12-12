import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeFlower } from "../../nature/AutoMovieArchetypeFlower";

/** The unit of each flower dimension. */
export const FLOWER_UNITS: Readonly<
  Record<AutoMovieArchetypeFlower.Dimension, AutoMovieArchetypeDrawSession.Unit>
> = {
  height: "m",
  bloom: "m",
  leaf: "m",
  mass: "kg",
};
