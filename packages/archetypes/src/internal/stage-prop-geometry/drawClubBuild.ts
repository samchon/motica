import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";
import { CLUB_BUILD_BANDS } from "./CLUB_BUILD_BANDS";
import { CLUB_BUILD_MODELS } from "./CLUB_BUILD_MODELS";
import { CLUB_BUILD_UNITS } from "./CLUB_BUILD_UNITS";
import type { ClubBuildDrawMaterial } from "./ClubBuildDrawMaterial";
import type { IClubBuildDrawResult } from "./IClubBuildDrawResult";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Draw the bat or screen practice profile under its original club namespace.
 */
export function drawClubBuild<Id extends AutoMovieArchetypeClub.Affordance = AutoMovieArchetypeClub.Affordance>(
  kind: AutoMovieArchetypeClub.Kind,
  params: Readonly<Omit<AutoMovieArchetypeClub.IParams, "kind">>,
  seed: number | undefined,
  name: string,
  material: ClubBuildDrawMaterial,
): AutoMovieArchetype.IAdmission<IClubBuildDrawResult<Id>> {
  if (!Object.hasOwn(CLUB_BUILD_BANDS, kind))
    return refuseArchetypeVariant("club", "kind", kind, CLUB_BUILD_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeClub.Dimension> =
    new AutoMovieArchetypeDrawSession("club", CLUB_BUILD_UNITS, seed, params, errors);
  const model: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeClub.Model,
    AutoMovieArchetypeClub.Dimension
  > = draw.model("model", params.model, CLUB_BUILD_MODELS[kind]);
  const d: Partial<Record<AutoMovieArchetypeClub.Dimension, number>> = {
    ...draw.dimensions(CLUB_BUILD_BANDS[kind], CLUB_BUILD_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeClub.Dimension
  > = new AutoMovieArchetypeBuilder({ material, id: params.id, name, draw });
  return { success: true, value: { builder, d } };
}
