import type { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import type { ICartModels } from "./ICartModels";
import type { ICartDimensionRange } from "./ICartDimensionRange";

/**
 * The least and the greatest read figure of one dimension over a kind's read
 * models, for a band that a model without that figure borrows from the models
 * with it, in the dimension's unit.
 */
export function spreadCartFigures(
  models: ICartModels["figures"][AutoMovieArchetypeCart.Kind],
  dimension: AutoMovieArchetypeCart.Dimension,
): ICartDimensionRange {
  const figures: number[] = Object.values(models ?? {})
    .map(
      (
        model:
          | Readonly<Partial<Record<AutoMovieArchetypeCart.Dimension, number>>>
          | undefined,
      ): number | undefined => model?.[dimension],
    )
    .filter(
      (figure: number | undefined): figure is number => figure !== undefined,
    );
  return { minimum: Math.min(...figures), maximum: Math.max(...figures) };
}
