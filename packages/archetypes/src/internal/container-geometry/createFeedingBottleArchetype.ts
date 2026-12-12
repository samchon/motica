import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFeedingBottle } from "../../props/AutoMovieArchetypeFeedingBottle";
import { FEEDING_BOTTLE_BANDS } from "./FEEDING_BOTTLE_BANDS";
import { FEEDING_BOTTLE_UNITS } from "./FEEDING_BOTTLE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A feeding bottle with a teat. */
export function createFeedingBottleArchetype(
  params: AutoMovieArchetypeFeedingBottle.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFeedingBottle.Affordance,
  AutoMovieArchetypeFeedingBottle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFeedingBottle.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "feedingBottle",
      FEEDING_BOTTLE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeFeedingBottle.Dimension, number> =
    draw.dimensions(FEEDING_BOTTLE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFeedingBottle.Affordance,
    AutoMovieArchetypeFeedingBottle.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "a feeding bottle",
    material: "plastic",
    draw,
  });
  const barrel: number = d.height - 0.03;
  builder.rod(
    "barrel",
    0.03,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, barrel, 0),
    {
      color: "#f4f1ea",
      share: 0.9,
    },
  );
  builder.rod(
    "teat",
    0.008,
    AutoMovieEngineVector3.create(0, barrel, 0),
    AutoMovieEngineVector3.create(0, d.height, 0),
    {
      color: "#e2b07a",
      share: 0.1,
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, barrel / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 0.06,
    length: barrel,
  });
  builder.affordance({
    id: "teat",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
