import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeMedal } from "../../props/AutoMovieArchetypeMedal";
import { MEDAL_BANDS } from "./MEDAL_BANDS";
import { MEDAL_UNITS } from "./MEDAL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a medal hanging along `-Y` from the ribbon top at the origin. */
export function createMedalArchetype(
  params: AutoMovieArchetypeMedal.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMedal.Affordance,
  AutoMovieArchetypeMedal.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeMedal.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeMedal.Dimension>(
      "medal",
      MEDAL_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeMedal.Dimension, number> =
    draw.dimensions(MEDAL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeMedal.Affordance,
    AutoMovieArchetypeMedal.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "medal",
    draw,
  });
  const thick: number = 0.008;
  builder.box(
    "ribbon",
    AutoMovieEngineVector3.create(0.035, d.ribbon, 0.002),
    AutoMovieEngineVector3.create(0, -d.ribbon / 2, 0),
    {
      color: "#1f4fa3",
    },
  );
  builder.rod(
    "disc",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, -d.ribbon - d.diameter / 2, -thick / 2),
    AutoMovieEngineVector3.create(0, -d.ribbon - d.diameter / 2, thick / 2),
    { color: "#c9a227" },
  );
  builder.affordance({
    id: "hold",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0.02 - d.ribbon, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "lateral",
    aperture: 0.002,
  });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, -d.ribbon - d.diameter / 2, -thick / 2),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
