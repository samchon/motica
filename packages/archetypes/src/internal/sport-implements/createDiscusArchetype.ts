import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeDiscus } from "../../sport/AutoMovieArchetypeDiscus";
import { DISCUS_BANDS } from "./DISCUS_BANDS";
import { DISCUS_UNITS } from "./DISCUS_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A competition discus, the men's or the women's. */
export function createDiscusArchetype(
  params: AutoMovieArchetypeDiscus.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDiscus.Affordance,
  AutoMovieArchetypeDiscus.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDiscus.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeDiscus.Dimension>(
      "discus",
      DISCUS_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeDiscus.Kind = params.kind;
  if (!Object.hasOwn(DISCUS_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, DISCUS_BANDS);
  const d: Record<AutoMovieArchetypeDiscus.Dimension, number> =
    draw.dimensions(DISCUS_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeDiscus.Affordance,
    AutoMovieArchetypeDiscus.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: `${kind}'s discus`,
    draw,
  });
  builder.rod(
    "disc",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.thickness, 0),
    { color: "#8a8d91" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.thickness / 2, 0),
    ),
    extent: null,
    grip: "hook",
    aperture: d.thickness,
  });
  builder.affordance({
    id: "rim",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.thickness, d.diameter / 2),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: d.diameter / 4,
  });
  return { success: true, value: builder.build(d.mass) };
}
