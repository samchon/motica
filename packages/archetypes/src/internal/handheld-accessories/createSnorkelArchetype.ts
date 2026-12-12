import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSnorkel } from "../../props/AutoMovieArchetypeSnorkel";
import { SNORKEL_BANDS } from "./SNORKEL_BANDS";
import { SNORKEL_UNITS } from "./SNORKEL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a snorkel with a mouthpiece and a vertical tube beside the head. */
export function createSnorkelArchetype(
  params: AutoMovieArchetypeSnorkel.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSnorkel.Affordance,
  AutoMovieArchetypeSnorkel.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSnorkel.Dimension> =
    new AutoMovieArchetypeDrawSession("snorkel", SNORKEL_UNITS, seed, params, errors);
  const d: Record<AutoMovieArchetypeSnorkel.Dimension, number> =
    draw.dimensions(SNORKEL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSnorkel.Affordance,
    AutoMovieArchetypeSnorkel.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "a snorkel",
    material: "rubber",
    draw,
  });
  builder.rod(
    "barrel",
    0.011,
    AutoMovieEngineVector3.create(0.04, 0, -0.03),
    AutoMovieEngineVector3.create(0.04, d.length, -0.03),
    {
      color: "#f2c230",
    },
  );
  builder.rod(
    "mouthpiece",
    0.011,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0.04, 0, -0.03),
    {
      color: "#1f2a36",
    },
  );
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "top",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0.04, d.length, -0.03),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
