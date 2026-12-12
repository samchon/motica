import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLandingMat } from "../../sport/AutoMovieArchetypeLandingMat";
import type { ILandingMatLayout } from "./ILandingMatLayout";
import { LANDING_MAT_BANDS } from "./LANDING_MAT_BANDS";
import { LANDING_MAT_LAYOUTS } from "./LANDING_MAT_LAYOUTS";
import { LANDING_MAT_UNITS } from "./LANDING_MAT_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A landing mat: the foam bed a high jumper or a pole vaulter comes down on. */
export function createLandingMatArchetype(
  params: AutoMovieArchetypeLandingMat.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLandingMat.Affordance,
  AutoMovieArchetypeLandingMat.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLandingMat.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLandingMat.Dimension>(
      "landingMat",
      LANDING_MAT_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeLandingMat.Kind = params.kind;
  if (!Object.hasOwn(LANDING_MAT_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, LANDING_MAT_BANDS);
  const layout: ILandingMatLayout =
    draw.model<AutoMovieArchetypeLandingMat.Layout>(
      "layout",
      params.layout,
      LANDING_MAT_LAYOUTS[kind],
    );
  const d: Partial<Record<AutoMovieArchetypeLandingMat.Dimension, number>> = {
    ...draw.dimensions(LANDING_MAT_BANDS[kind], LANDING_MAT_BANDS),
    ...layout.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length!;
  const width: number = d.width!;
  const height: number = d.height!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLandingMat.Affordance,
    AutoMovieArchetypeLandingMat.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name:
      kind === "highJump" ? "high jump mat" : `pole vault mat ${layout.name}`,
    draw,
  });
  builder.box(
    "bed",
    AutoMovieEngineVector3.create(width, height, length),
    AutoMovieEngineVector3.create(0, height / 2, 0),
    { color: "#2f5d9e" },
  );
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass!) };
}
