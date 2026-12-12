import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeHeavyBag } from "../../gym/AutoMovieArchetypeHeavyBag";
import { HEAVY_BAG_BANDS } from "./HEAVY_BAG_BANDS";
import { HEAVY_BAG_UNITS } from "./HEAVY_BAG_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A hanging heavy bag: a cylinder of the drawn height and diameter hanging from
 * its hook.
 */
export function createHeavyBagArchetype(
  params: AutoMovieArchetypeHeavyBag.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHeavyBag.Affordance,
  AutoMovieArchetypeHeavyBag.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHeavyBag.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHeavyBag.Dimension>(
      "heavyBag",
      HEAVY_BAG_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeHeavyBag.Dimension, number> =
    draw.dimensions(HEAVY_BAG_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHeavyBag.Affordance,
    AutoMovieArchetypeHeavyBag.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "heavy bag",
    draw,
  });
  const top: number = 0;
  const radius: number = d.diameter / 2;
  builder.rod(
    "bag",
    radius,
    AutoMovieEngineVector3.create(0, top, 0),
    AutoMovieEngineVector3.create(0, top - d.height, 0),
    {
      color: "#2b2b2e",
    },
  );
  builder.affordance({
    id: "target",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top - d.height / 2, radius),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.diameter,
    depth: d.height,
  });
  builder.affordance({
    id: "hook",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
