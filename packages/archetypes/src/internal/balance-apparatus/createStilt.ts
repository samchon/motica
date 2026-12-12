import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeStilt } from "../../gym/AutoMovieArchetypeStilt";
import { STILT_BANDS } from "./STILT_BANDS";
import { STILT_PLATFORM } from "./STILT_PLATFORM";
import { STILT_POLE } from "./STILT_POLE";
import { STILT_UNITS } from "./STILT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A walking stilt: a foot platform strapped under the foot on an upright pole
 * that ends in a rubber tip.
 *
 * It stands on its tip at the origin, the pole along `Y`. `foot` is the
 * platform's top at the pole's head, `+Y` up, `+Z` the toes' way: the sole
 * stands there. `tip` is the pole's foot on the floor.
 *
 * @param params Any dimension the author fixes.
 * @param seed The seed that draws every dimension left free inside its band;
 *   absent, each takes the middle of its band.
 * @returns The stilt.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createStilt(
  params: AutoMovieArchetypeStilt.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStilt.Affordance,
  AutoMovieArchetypeStilt.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStilt.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeStilt.Dimension>(
      "stilt",
      STILT_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeStilt.Dimension, number> = draw.dimensions(
    STILT_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStilt.Affordance,
    AutoMovieArchetypeStilt.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "stilt",
    draw,
  });
  builder.rod(
    "pole",
    STILT_POLE,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.height - STILT_PLATFORM, 0),
    { color: "#8a6a44" },
  );
  builder.box(
    "platform",
    AutoMovieEngineVector3.create(0.1, STILT_PLATFORM, d.length),
    AutoMovieEngineVector3.create(0, d.height - STILT_PLATFORM / 2, 0),
    { color: "#5b4a3a" },
  );
  builder.affordance({
    id: "foot",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
    width: 0.1,
    depth: d.length,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: 2 * STILT_POLE,
    depth: 2 * STILT_POLE,
  });
  return { success: true, value: builder.build(d.mass) };
}
