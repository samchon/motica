import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { ISmokingPropDrawModel } from "./ISmokingPropDrawModel";
import type { ISmokingPropDrawParams } from "./ISmokingPropDrawParams";
import type { ISmokingPropDrawPrepareResult } from "./ISmokingPropDrawPrepareResult";
import { SMOKING_PROP_DRAW_BANDS } from "./SMOKING_PROP_DRAW_BANDS";
import { SMOKING_PROP_DRAW_MODELS } from "./SMOKING_PROP_DRAW_MODELS";
import { SMOKING_PROP_DRAW_UNITS } from "./SMOKING_PROP_DRAW_UNITS";
import type { SmokingPropDrawAffordance } from "./SmokingPropDrawAffordance";
import type { SmokingPropDrawDimension } from "./SmokingPropDrawDimension";
import type { SmokingPropDrawKind } from "./SmokingPropDrawKind";
import type { SmokingPropDrawModel } from "./SmokingPropDrawModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Prepare an empty builder and the previously recorded smoking dimensions.
 *
 * @param params Fixed dimensions in metres or kilograms, an optional scene ID,
 *   and a model where the saved recipe has one.
 * @param seed The seed that draws the saved dimensions and model, or undefined
 *   for the original defaults.
 * @param kind The saved kind whose recipe is used.
 * @returns The builder and dimensions the named producer reads.
 * @throws {IAutoMovieArchetypeError} When the model or a fixed parameter lies
 *   outside its admitted recipe.
 */
export function prepareSmokingPropDraw<Id extends SmokingPropDrawAffordance>(
  kind: SmokingPropDrawKind,
  params: Omit<ISmokingPropDrawParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<ISmokingPropDrawPrepareResult<Id>> {
  if (!Object.hasOwn(SMOKING_PROP_DRAW_BANDS, kind))
    return refuseArchetypeVariant("smoking", "kind", kind, SMOKING_PROP_DRAW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<SmokingPropDrawDimension> =
    new AutoMovieArchetypeDrawSession<SmokingPropDrawDimension>(
      "smoking",
      SMOKING_PROP_DRAW_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: Partial<Record<SmokingPropDrawDimension, number>> = draw.dimensions(
    SMOKING_PROP_DRAW_BANDS[kind],
    SMOKING_PROP_DRAW_BANDS,
  );
  // A lighter is one of BIC's two models whole.
  const model: ISmokingPropDrawModel = draw.model<SmokingPropDrawModel>(
    "model",
    params.model,
    SMOKING_PROP_DRAW_MODELS[kind],
  );
  const d: Partial<Record<SmokingPropDrawDimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<Id, SmokingPropDrawDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: "soft",
      id: params.id,
      name: model.name === undefined ? kind : `${kind} ${model.name}`,
      draw,
    });
  return { success: true, value: { builder, d } };
}
