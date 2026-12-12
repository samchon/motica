import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { ILongImplementDrawModel } from "./ILongImplementDrawModel";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";
import type { ILongImplementDrawPrepareResult } from "./ILongImplementDrawPrepareResult";
import { LONG_IMPLEMENT_DRAW_BANDS } from "./LONG_IMPLEMENT_DRAW_BANDS";
import { LONG_IMPLEMENT_DRAW_MODELS } from "./LONG_IMPLEMENT_DRAW_MODELS";
import { LONG_IMPLEMENT_DRAW_UNITS } from "./LONG_IMPLEMENT_DRAW_UNITS";
import type { LongImplementDrawAffordance } from "./LongImplementDrawAffordance";
import type { LongImplementDrawBands } from "./LongImplementDrawBands";
import type { LongImplementDrawDimension } from "./LongImplementDrawDimension";
import type { LongImplementDrawKind } from "./LongImplementDrawKind";
import type { LongImplementDrawModel } from "./LongImplementDrawModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Prepare an empty builder and the previously recorded longTool dimensions.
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
export function prepareLongImplementDraw<
  Kind extends LongImplementDrawKind,
  Id extends LongImplementDrawAffordance,
>(
  kind: Kind,
  params: Omit<ILongImplementDrawParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<ILongImplementDrawPrepareResult<Kind, Id>> {
  if (!Object.hasOwn(LONG_IMPLEMENT_DRAW_BANDS, kind))
    return refuseArchetypeVariant("longTool", "kind", kind, LONG_IMPLEMENT_DRAW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<LongImplementDrawDimension> =
    new AutoMovieArchetypeDrawSession<LongImplementDrawDimension>(
      "longTool",
      LONG_IMPLEMENT_DRAW_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: AutoMovieArchetypeDrawSession.Dimensions<LongImplementDrawBands[Kind]> = draw.dimensions(
    LONG_IMPLEMENT_DRAW_BANDS[kind],
    LONG_IMPLEMENT_DRAW_BANDS,
  );
  // A fishing rod is one of Daiwa's Ninja X spinning rods whole.
  const model: ILongImplementDrawModel = draw.model<LongImplementDrawModel>(
    "model",
    params.model,
    LONG_IMPLEMENT_DRAW_MODELS[kind],
  );
  const d: ILongImplementDrawPrepareResult<Kind, Id>["d"] = {
    ...drawn,
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<Id, LongImplementDrawDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: "wood",
      id: params.id,
      name: kind,
      draw,
    });
  return { success: true, value: { builder, d } };
}
