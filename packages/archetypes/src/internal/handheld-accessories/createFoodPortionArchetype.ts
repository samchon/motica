import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFoodPortion } from "../../props/AutoMovieArchetypeFoodPortion";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { FOOD_PORTION_SIZES } from "./FOOD_PORTION_SIZES";

/**
 * A plated portion of food: a steak cut at the table, a bite-sized piece of it,
 * or a morsel taken with chopsticks or a serving spoon.
 */
export function createFoodPortionArchetype(
  params: AutoMovieArchetypeFoodPortion.IParams,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFoodPortion.Affordance,
  AutoMovieArchetypeFoodPortion.Dimension
> {
  const kind: AutoMovieArchetypeFoodPortion.Kind = params.kind;
  if (!Object.hasOwn(FOOD_PORTION_SIZES, kind))
    return refuseArchetypeVariant("foodPortion", "kind", kind, FOOD_PORTION_SIZES);
  const size: AutoMovieArchetypeFoodPortion.ISize = FOOD_PORTION_SIZES[kind];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFoodPortion.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "foodPortion",
      { width: "m", height: "m", mass: "kg" },
      undefined,
    );
  draw.derive("width", size.width);
  draw.derive("height", size.height);
  draw.derive("mass", size.mass);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFoodPortion.Affordance,
    AutoMovieArchetypeFoodPortion.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id ?? kind,
    name: kind,
    material: "foam",
    draw,
  });
  builder.box(
    "portion",
    AutoMovieEngineVector3.create(size.width, size.height, size.depth),
    AutoMovieEngineVector3.create(0, size.height / 2, 0),
    { color: kind === "morsel" ? "#e8d9b0" : "#7a3b2a" },
  );
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, size.height, 0),
    ),
    extent: null,
    width: size.width,
    depth: size.depth,
  });
  builder.affordance({
    id: "base",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "pick",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, size.height, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(size.mass) };
}
