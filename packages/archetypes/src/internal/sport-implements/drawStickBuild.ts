import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeStick } from "../../sport/AutoMovieArchetypeStick";
import type { IStickBuildDrawResult } from "./IStickBuildDrawResult";
import { STICK_BUILD_BANDS } from "./STICK_BUILD_BANDS";
import { STICK_BUILD_NAMES } from "./STICK_BUILD_NAMES";
import { STICK_BUILD_UNITS } from "./STICK_BUILD_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Draw a stick profile in its original seed domain and prepare its builder.
 */
export function drawStickBuild<Id extends AutoMovieArchetypeStick.Affordance>(
  kind: AutoMovieArchetypeStick.Kind,
  params: Readonly<Omit<AutoMovieArchetypeStick.IParams, "kind">>,
  seed: number | undefined,
): AutoMovieArchetype.IAdmission<IStickBuildDrawResult<Id>> {
  if (!Object.hasOwn(STICK_BUILD_BANDS, kind))
    return refuseArchetypeVariant("stick", "kind", kind, STICK_BUILD_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const drawStickBuild: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStick.Dimension> =
    new AutoMovieArchetypeDrawSession("stick", STICK_BUILD_UNITS, seed, params, errors);
  const d: Partial<Record<AutoMovieArchetypeStick.Dimension, number>> =
    drawStickBuild.dimensions(STICK_BUILD_BANDS[kind], STICK_BUILD_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeStick.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "lacrosse" ? "metal" : "wood",
    id: params.id,
    name: STICK_BUILD_NAMES[kind],
    draw: drawStickBuild,
  });
  return { success: true, value: { builder, d } };
}
