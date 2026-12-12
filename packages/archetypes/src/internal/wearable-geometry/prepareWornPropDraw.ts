import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IWornPropDrawParams } from "./IWornPropDrawParams";
import type { IWornPropDrawPrepareResult } from "./IWornPropDrawPrepareResult";
import { WORN_PROP_DRAW_BANDS } from "./WORN_PROP_DRAW_BANDS";
import { WORN_PROP_DRAW_UNITS } from "./WORN_PROP_DRAW_UNITS";
import type { WornPropDrawAffordance } from "./WornPropDrawAffordance";
import type { WornPropDrawDimension } from "./WornPropDrawDimension";
import type { WornPropDrawKind } from "./WornPropDrawKind";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Admit the dimensions for one saved wearable shape.
 *
 * @param kind Selector for the applicable measurement record.
 * @param params Optional ID and finite fixed values accepted by that record.
 * @param seed Numeric seed or undefined for the original band defaults.
 * @returns The four admitted dimensions and a builder using the same draw.
 * @throws {IAutoMovieArchetypeError} If a fixed value is inadmissible.
 */
export function prepareWornPropDraw<Id extends WornPropDrawAffordance>(
  kind: WornPropDrawKind,
  params: Omit<IWornPropDrawParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IWornPropDrawPrepareResult<Id>> {
  if (!Object.hasOwn(WORN_PROP_DRAW_BANDS, kind))
    return refuseArchetypeVariant("wearable", "kind", kind, WORN_PROP_DRAW_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<WornPropDrawDimension> =
    new AutoMovieArchetypeDrawSession<WornPropDrawDimension>(
      "wearable",
      WORN_PROP_DRAW_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<WornPropDrawDimension, number> = draw.dimensions(
    WORN_PROP_DRAW_BANDS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<Id, WornPropDrawDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: "plastic",
      id: params.id,
      name: kind,
      draw,
    });
  return { success: true, value: { builder, d } };
}
