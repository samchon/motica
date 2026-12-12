import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSwimFin } from "../../props/AutoMovieArchetypeSwimFin";
import { SWIM_FIN_BANDS } from "./SWIM_FIN_BANDS";
import { SWIM_FIN_UNITS } from "./SWIM_FIN_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build one rubber full-foot swimming fin. */
export function createSwimFinArchetype(
  params: AutoMovieArchetypeSwimFin.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSwimFin.Affordance,
  AutoMovieArchetypeSwimFin.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSwimFin.Dimension> =
    new AutoMovieArchetypeDrawSession("swimFin", SWIM_FIN_UNITS, seed, params, errors);
  const d: Record<AutoMovieArchetypeSwimFin.Dimension, number> =
    draw.dimensions(SWIM_FIN_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSwimFin.Affordance,
    AutoMovieArchetypeSwimFin.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "swim fin",
    material: "rubber",
    draw,
  });
  builder.box(
    "pocket",
    AutoMovieEngineVector3.create(0.11, 0.08, 0.28),
    AutoMovieEngineVector3.create(0, 0.04, 0.12),
    {
      color: "#1f2a36",
    },
  );
  builder.box(
    "blade",
    AutoMovieEngineVector3.create(d.width, 0.006, d.length),
    AutoMovieEngineVector3.create(0, 0.01, 0.26 + d.length / 2),
    {
      color: "#2b7fd0",
    },
  );
  builder.affordance({
    id: "blade",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0.013, 0.26 + d.length / 2),
    ),
    extent: null,
    width: d.width,
    depth: d.length,
  });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0.07, 0.04),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
