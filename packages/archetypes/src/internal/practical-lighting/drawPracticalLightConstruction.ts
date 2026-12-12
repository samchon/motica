import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import type { IPracticalLightConstructionDrawn } from "./IPracticalLightConstructionDrawn";
import { LIGHT_BANDS } from "./LIGHT_BANDS";
import { LIGHT_UNITS } from "./LIGHT_UNITS";
import { PRACTICAL_LIGHT_CONSTRUCTION_NAMES } from "./PRACTICAL_LIGHT_CONSTRUCTION_NAMES";
import type { PracticalLightConstructionBuilder } from "./PracticalLightConstructionBuilder";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Open the saved draw stream for the light's particular body and mounting form.
 */
export function drawPracticalLightConstruction<Id extends AutoMovieArchetypeLight.Affordance>(
  kind: AutoMovieArchetypeLight.Kind,
  params: Omit<AutoMovieArchetypeLight.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IPracticalLightConstructionDrawn<Id>> {
  if (!Object.hasOwn(LIGHT_BANDS, kind))
    return refuseArchetypeVariant("light", "kind", kind, LIGHT_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLight.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLight.Dimension>(
      "light",
      LIGHT_UNITS,
      seed,
      params,
      errors,
    );
  const d: Partial<Record<AutoMovieArchetypeLight.Dimension, number>> =
    session.dimensions(LIGHT_BANDS[kind], LIGHT_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: PracticalLightConstructionBuilder<Id> = new AutoMovieArchetypeBuilder({
    material: kind === "candle" ? "wax" : "composite",
    acoustic:
      kind === "fireTorch" ? "wood" : kind === "candle" ? "soft" : "metal",
    id: params.id,
    name: PRACTICAL_LIGHT_CONSTRUCTION_NAMES[kind],
    draw: session,
  });
  return { success: true, value: { builder, d } };
}
