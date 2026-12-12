import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { AutoMovieArchetypeMobilityAid } from "../../props/AutoMovieArchetypeMobilityAid";
import type { IMobilityAidConstructionDrawModel } from "./IMobilityAidConstructionDrawModel";
import type { IMobilityAidConstructionDrawn } from "./IMobilityAidConstructionDrawn";
import { MOBILITY_AID_BANDS } from "./MOBILITY_AID_BANDS";
import { MOBILITY_AID_CONSTRUCTION_NAMES } from "./MOBILITY_AID_CONSTRUCTION_NAMES";
import { MOBILITY_AID_MODELS } from "./MOBILITY_AID_MODELS";
import { MOBILITY_AID_UNITS } from "./MOBILITY_AID_UNITS";
import type { MobilityAidConstructionBuilder } from "./MobilityAidConstructionBuilder";
import { WALKER_HANDLE_HEIGHTS } from "./WALKER_HANDLE_HEIGHTS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Draw the selected stand or aid's admitted dimensions in the historical
 * stream.
 */
export function drawMobilityAidConstruction<Id extends AutoMovieArchetypeMobilityAid.Affordance>(
  kind: AutoMovieArchetypeMobilityAid.Kind,
  params: Omit<AutoMovieArchetypeMobilityAid.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IAdmission<IMobilityAidConstructionDrawn<Id>> {
  if (!Object.hasOwn(MOBILITY_AID_BANDS, kind))
    return refuseArchetypeVariant("mobilityAid", "kind", kind, MOBILITY_AID_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const session: AutoMovieArchetypeDrawSession<AutoMovieArchetypeMobilityAid.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeMobilityAid.Dimension>(
      "mobilityAid",
      MOBILITY_AID_UNITS,
      seed,
      params,
      errors,
    );
  // A walker is Drive's adult or junior model whole, its handle height drawn in that model's own range.
  const model: IMobilityAidConstructionDrawModel = session.model<AutoMovieArchetypeMobilityAid.Model>(
    "model",
    params.model,
    MOBILITY_AID_MODELS[kind],
  );
  // The model's own range bands its height, so the author's height is checked in it.
  const range: IAutoMovieArchetypeBand | undefined =
    model.name === undefined ? undefined : WALKER_HANDLE_HEIGHTS[model.name];
  const d: Partial<Record<AutoMovieArchetypeMobilityAid.Dimension, number>> = {
    ...session.dimensions(
      range === undefined
        ? MOBILITY_AID_BANDS[kind]
        : { ...MOBILITY_AID_BANDS[kind], height: range },
      MOBILITY_AID_BANDS,
    ),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: MobilityAidConstructionBuilder<Id> = new AutoMovieArchetypeBuilder(
    {
      material: "composite",
      acoustic: "wood",
      id: params.id,
      name: MOBILITY_AID_CONSTRUCTION_NAMES[kind],
      draw: session,
    },
  );
  return { success: true, value: { builder, d } };
}
