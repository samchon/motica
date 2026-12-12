import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IStationeryDrawModel } from "./IStationeryDrawModel";
import type { IStationeryDrawParams } from "./IStationeryDrawParams";
import type { IStationeryDrawPrepareResult } from "./IStationeryDrawPrepareResult";
import { STATIONERY_DRAW_BANDS } from "./STATIONERY_DRAW_BANDS";
import { STATIONERY_DRAW_MODELS } from "./STATIONERY_DRAW_MODELS";
import { STATIONERY_DRAW_NAMES } from "./STATIONERY_DRAW_NAMES";
import { STATIONERY_DRAW_UNITS } from "./STATIONERY_DRAW_UNITS";
import type { StationeryDrawAffordance } from "./StationeryDrawAffordance";
import type { StationeryDrawDimension } from "./StationeryDrawDimension";
import type { StationeryDrawKind } from "./StationeryDrawKind";
import type { StationeryDrawModel } from "./StationeryDrawModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Read the model's applicable band values and catalogue figures.
 *
 * @param kind Saved selector whose measurement record applies.
 * @param params Optional ID and fixed dimensions or clipboard model.
 * @param seed Numeric seed or undefined for the original defaults.
 * @returns The selected dimensions and a builder using their provenance.
 * @throws {IAutoMovieArchetypeError} If a setting or model is inadmissible.
 */
export function prepareStationeryDraw<Id extends StationeryDrawAffordance>(
  kind: StationeryDrawKind,
  params: Omit<IStationeryDrawParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IStationeryDrawPrepareResult<Id>> {
  if (!Object.hasOwn(STATIONERY_DRAW_BANDS, kind))
    return refuseArchetypeVariant("stationery", "kind", kind, STATIONERY_DRAW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<StationeryDrawDimension> =
    new AutoMovieArchetypeDrawSession<StationeryDrawDimension>(
      "stationery",
      STATIONERY_DRAW_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: Partial<Record<StationeryDrawDimension, number>> = draw.dimensions(
    STATIONERY_DRAW_BANDS[kind],
    STATIONERY_DRAW_BANDS,
  );
  // A clipboard is one of Esselte's two models whole.
  const model: IStationeryDrawModel = draw.model<StationeryDrawModel>(
    "model",
    params.model,
    STATIONERY_DRAW_MODELS[kind],
  );
  const d: Partial<Record<StationeryDrawDimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<Id, StationeryDrawDimension> =
    new AutoMovieArchetypeBuilder({
      material: kind === "paper" || kind === "map" ? "paper" : "composite",
      acoustic: kind === "paper" || kind === "map" ? "soft" : "plastic",
      id: params.id,
      name: STATIONERY_DRAW_NAMES[kind],
      draw,
    });
  return { success: true, value: { builder, d } };
}
