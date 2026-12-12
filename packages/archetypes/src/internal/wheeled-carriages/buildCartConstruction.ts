import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { CartBuild } from "./CartBuild";
import type { ICartConstructionModel } from "./ICartConstructionModel";
import { fitCartModels } from "./fitCartModels";

/**
 * Assembles a land carrier of one kind. The read model is drawn first, among
 * the models made for a fixed horse, then the castors and the shafts; the
 * bands and the model's ranges draw what they leave, `fit` derives the harness
 * figures, and `build` adds the geometry.
 */
export function buildCartConstruction(
  kind: AutoMovieArchetypeCart.Kind,
  params: Omit<AutoMovieArchetypeCart.IParams, "kind">,
  seed: number | undefined,
  build: CartBuild,
  fit?: (draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCart.Dimension>) => void,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCart.Affordance,
  AutoMovieArchetypeCart.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCart.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCart.Dimension>(
      "cart",
      AutoMovieArchetypeCart.UNITS,
      seed,
      params,
      errors,
    );
  const model: ICartConstructionModel =
    draw.model<AutoMovieArchetypeCart.Model>(
      "model",
      params.model,
      params.model === undefined
        ? fitCartModels(AutoMovieArchetypeCart.MODELS.figures[kind], {
            ...params,
            kind,
          })
        : AutoMovieArchetypeCart.MODELS.figures[kind],
    );
  draw.model<AutoMovieArchetypeCart.Castor>(
    "castor",
    params.castor,
    AutoMovieArchetypeCart.MODELS.castors[kind],
  );
  if (model.name !== undefined || params.model === undefined)
    draw.model<AutoMovieArchetypeCart.Shaft>(
      "shaft",
      params.shaft,
      model.name === undefined
        ? undefined
        : AutoMovieArchetypeCart.MODELS.shafts[model.name],
    );
  draw.dimensions(
    {
      ...AutoMovieArchetypeCart.BANDS[kind],
      ...(model.name === undefined
        ? {}
        : AutoMovieArchetypeCart.MODELS.ranges[model.name]),
    },
    AutoMovieArchetypeCart.BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  fit?.(draw);
  const d: Partial<Record<AutoMovieArchetypeCart.Dimension, number>> = {
    ...draw.values,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCart.Affordance,
    AutoMovieArchetypeCart.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "trolley" || kind === "wheelbarrow" ? "metal" : "wood",
    id: params.id,
    name: AutoMovieArchetypeCart.NAMES[kind],
    draw,
  });
  build(builder, d);
  return { success: true, value: builder.build(d.mass!, AutoMovieArchetypeCart.RESTS[kind]) };
}
