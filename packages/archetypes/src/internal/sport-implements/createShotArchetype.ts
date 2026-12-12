import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeShot } from "../../sport/AutoMovieArchetypeShot";
import { SHOT_BANDS } from "./SHOT_BANDS";
import { SHOT_UNITS } from "./SHOT_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A competition shot, the men's or the women's. */
export function createShotArchetype(
  params: AutoMovieArchetypeShot.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShot.Affordance,
  AutoMovieArchetypeShot.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeShot.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeShot.Dimension>(
      "shot",
      SHOT_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeShot.Kind = params.kind;
  if (!Object.hasOwn(SHOT_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, SHOT_BANDS);
  const d: Record<AutoMovieArchetypeShot.Dimension, number> = draw.dimensions(
    SHOT_BANDS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeShot.Affordance,
    AutoMovieArchetypeShot.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "iron",
    id: params.id,
    name: `${kind}'s shot`,
    draw,
  });
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.diameter / 2,
    0,
  );
  builder.ball("shot", d.diameter / 2, centre, { color: "#4a4d52" });
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      centre,
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.diameter,
  });
  return { success: true, value: builder.build(d.mass) };
}
