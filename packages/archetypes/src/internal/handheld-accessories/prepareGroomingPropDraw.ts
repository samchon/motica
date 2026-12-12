import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import { GROOMING_PROP_DRAW_BANDS } from "./GROOMING_PROP_DRAW_BANDS";
import { GROOMING_PROP_DRAW_MODELS } from "./GROOMING_PROP_DRAW_MODELS";
import { GROOMING_PROP_DRAW_NAMES } from "./GROOMING_PROP_DRAW_NAMES";
import { GROOMING_PROP_DRAW_TUBE_LENGTHS } from "./GROOMING_PROP_DRAW_TUBE_LENGTHS";
import { GROOMING_PROP_DRAW_UNITS } from "./GROOMING_PROP_DRAW_UNITS";
import type { GroomingPropDrawAffordance } from "./GroomingPropDrawAffordance";
import type { GroomingPropDrawDimension } from "./GroomingPropDrawDimension";
import type { GroomingPropDrawKind } from "./GroomingPropDrawKind";
import type { GroomingPropDrawModel } from "./GroomingPropDrawModel";
import type { IGroomingPropDrawModel } from "./IGroomingPropDrawModel";
import type { IGroomingPropDrawParams } from "./IGroomingPropDrawParams";
import type { IGroomingPropDrawPrepareResult } from "./IGroomingPropDrawPrepareResult";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Admit one personal-care record and return its ready geometry builder.
 *
 * The tube model sets width and selects a compatible length band. A razor
 * model specifies its length and mass together.
 *
 * @param kind Selector whose measurement tables apply.
 * @param params Optional ID, applicable finite measurements and model.
 * @param seed Numeric seed for omitted values and model choice.
 * @returns A builder carrying the same provenance as the returned
 *   measurements.
 * @throws {IAutoMovieArchetypeError} If a model or fixed value is
 *   inadmissible.
 */
export function prepareGroomingPropDraw<Id extends GroomingPropDrawAffordance>(
  kind: GroomingPropDrawKind,
  params: Omit<IGroomingPropDrawParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IGroomingPropDrawPrepareResult<Id>> {
  if (!Object.hasOwn(GROOMING_PROP_DRAW_BANDS, kind))
    return refuseArchetypeVariant("careItem", "kind", kind, GROOMING_PROP_DRAW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<GroomingPropDrawDimension> =
    new AutoMovieArchetypeDrawSession<GroomingPropDrawDimension>(
      "careItem",
      GROOMING_PROP_DRAW_UNITS,
      seed,
      params,
      errors,
    );
  // A tube is one of Alltub's diameters, its length drawn in that diameter's own range; a razor one of the two razors read, whole.
  const model: IGroomingPropDrawModel = draw.model<GroomingPropDrawModel>(
    "model",
    params.model,
    GROOMING_PROP_DRAW_MODELS[kind],
  );
  // The model's own range bands its length, so the author's length is checked in it.
  const range: IAutoMovieArchetypeBand | undefined =
    model.name === undefined
      ? undefined
      : GROOMING_PROP_DRAW_TUBE_LENGTHS[model.name];
  const d: Partial<Record<GroomingPropDrawDimension, number>> = {
    ...draw.dimensions(
      range === undefined ? GROOMING_PROP_DRAW_BANDS[kind] : { ...GROOMING_PROP_DRAW_BANDS[kind], length: range },
      GROOMING_PROP_DRAW_BANDS,
    ),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<Id, GroomingPropDrawDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: kind === "tissue" ? "soft" : "plastic",
      id: params.id,
      name: GROOMING_PROP_DRAW_NAMES[kind],
      draw,
    });
  return { success: true, value: { builder, d } };
}
