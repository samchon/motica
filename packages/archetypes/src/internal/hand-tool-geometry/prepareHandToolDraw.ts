import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { HAND_TOOL_DRAW_BANDS } from "./HAND_TOOL_DRAW_BANDS";
import { HAND_TOOL_DRAW_MODELS } from "./HAND_TOOL_DRAW_MODELS";
import { HAND_TOOL_DRAW_UNITS } from "./HAND_TOOL_DRAW_UNITS";
import type { HandToolDrawAffordance } from "./HandToolDrawAffordance";
import type { HandToolDrawBands } from "./HandToolDrawBands";
import type { HandToolDrawDimension } from "./HandToolDrawDimension";
import type { HandToolDrawKind } from "./HandToolDrawKind";
import type { HandToolDrawModel } from "./HandToolDrawModel";
import type { IHandToolDrawModel } from "./IHandToolDrawModel";
import type { IHandToolDrawParams } from "./IHandToolDrawParams";
import type { IHandToolDrawPrepareResult } from "./IHandToolDrawPrepareResult";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Admit the selected tool's settings and prepare its geometry.
 *
 * @param kind Saved selector for the applicable bands and model tables.
 * @param params Optional ID, compatible fixed values and table-knife model.
 * @param seed Numeric seed for omitted measurements and model choice.
 * @returns The admitted dimensions and a builder from the same draw.
 * @throws {IAutoMovieArchetypeError} If a model or fixed setting is
 *   inadmissible.
 */
export function prepareHandToolDraw<
  Kind extends HandToolDrawKind,
  Id extends HandToolDrawAffordance,
>(
  kind: Kind,
  params: Omit<IHandToolDrawParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IHandToolDrawPrepareResult<Kind, Id>> {
  if (!Object.hasOwn(HAND_TOOL_DRAW_BANDS, kind))
    return refuseArchetypeVariant("tool", "kind", kind, HAND_TOOL_DRAW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<HandToolDrawDimension> =
    new AutoMovieArchetypeDrawSession<HandToolDrawDimension>(
      "tool",
      HAND_TOOL_DRAW_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: AutoMovieArchetypeDrawSession.Dimensions<HandToolDrawBands[Kind]> = draw.dimensions(
    HAND_TOOL_DRAW_BANDS[kind],
    HAND_TOOL_DRAW_BANDS,
  );
  // A table knife is one of the two read knives whole.
  const model: IHandToolDrawModel = draw.model<HandToolDrawModel>(
    "model",
    params.model,
    HAND_TOOL_DRAW_MODELS[kind],
  );
  const d: IHandToolDrawPrepareResult<Kind, Id>["d"] = {
    ...drawn,
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<Id, HandToolDrawDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: "metal",
      id: params.id,
      name: kind,
      draw,
    });
  return { success: true, value: { builder, d } };
}
