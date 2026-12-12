import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeScubaSet } from "../../props/AutoMovieArchetypeScubaSet";
import { SCUBA_SET_BANDS } from "./SCUBA_SET_BANDS";
import { SCUBA_SET_UNITS } from "./SCUBA_SET_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A scuba cylinder on a buoyancy jacket, with its first-stage regulator. */
export function createScubaSetArchetype(
  params: AutoMovieArchetypeScubaSet.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeScubaSet.Affordance,
  AutoMovieArchetypeScubaSet.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeScubaSet.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "scubaSet",
      SCUBA_SET_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeScubaSet.Dimension, number> =
    draw.dimensions(SCUBA_SET_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeScubaSet.Affordance,
    AutoMovieArchetypeScubaSet.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "a scuba set",
    material: "steel",
    draw,
  });
  builder.rod(
    "cylinder",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, -d.length / 2, 0.02 + d.diameter / 2),
    AutoMovieEngineVector3.create(0, d.length / 2, 0.02 + d.diameter / 2),
    { color: "#c8cdd1" },
  );
  builder.box(
    "jacket",
    AutoMovieEngineVector3.create(0.36, 0.5, 0.06),
    AutoMovieEngineVector3.create(0, 0, -0.03),
    {
      color: "#1f2a36",
    },
  );
  builder.ball(
    "first-stage",
    0.035,
    AutoMovieEngineVector3.create(
      0,
      d.length / 2 + 0.03,
      0.02 + d.diameter / 2,
    ),
    {
      color: "#6b7177",
    },
  );
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, -0.06),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "regulator",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0.1, d.length / 2 + 0.05, -0.15),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
