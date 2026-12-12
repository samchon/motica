import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";

/** Adds one carrier form's model-space geometry and contacts to its builder. */
export type CartBuild = (
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  >,
  dimensions: Readonly<
    Partial<Record<AutoMovieArchetypeCart.Dimension, number>>
  >,
) => void;
