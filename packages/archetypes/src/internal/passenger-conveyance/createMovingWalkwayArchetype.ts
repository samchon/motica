import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeMovingWalkway } from "../../architecture/AutoMovieArchetypeMovingWalkway";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { MOVING_WALKWAY_BANDS } from "./MOVING_WALKWAY_BANDS";
import { MOVING_WALKWAY_LANDING as LANDING } from "./MOVING_WALKWAY_LANDING";
import { MOVING_WALKWAY_PLATE } from "./MOVING_WALKWAY_PLATE";
import { MOVING_WALKWAY_RAIL_OFFSET } from "./MOVING_WALKWAY_RAIL_OFFSET";
import { MOVING_WALKWAY_UNITS } from "./MOVING_WALKWAY_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A horizontal moving walkway (autowalk): a level pallet band between two
 * combs, flush with the landings at `y = 0`.
 */
export function createMovingWalkwayArchetype(
  params: AutoMovieArchetypeMovingWalkway.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMovingWalkway.Affordance,
  AutoMovieArchetypeMovingWalkway.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeMovingWalkway.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "movingWalkway",
      MOVING_WALKWAY_UNITS,
      seed,
      params,
      errors,
    );
  const {
    length,
    width,
    handrail,
    mass,
  }: Record<AutoMovieArchetypeMovingWalkway.Dimension, number> =
    draw.dimensions(MOVING_WALKWAY_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeMovingWalkway.Affordance,
    AutoMovieArchetypeMovingWalkway.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "moving walkway",
    material: "steel",
    draw,
  });
  const rail: number =
    width / 2 + MOVING_WALKWAY_RAIL_OFFSET;
  builder.box(
    "entryLanding",
    AutoMovieEngineVector3.create(2 * rail, MOVING_WALKWAY_PLATE, LANDING),
    AutoMovieEngineVector3.create(0, -MOVING_WALKWAY_PLATE / 2, -LANDING / 2),
    { color: "#8a8f96" },
  );
  builder.box(
    "exitLanding",
    AutoMovieEngineVector3.create(2 * rail, MOVING_WALKWAY_PLATE, LANDING),
    AutoMovieEngineVector3.create(
      0,
      -MOVING_WALKWAY_PLATE / 2,
      length + LANDING / 2,
    ),
    { color: "#8a8f96" },
  );
  builder.box(
    "band",
    AutoMovieEngineVector3.create(width, MOVING_WALKWAY_PLATE, length),
    AutoMovieEngineVector3.create(0, -MOVING_WALKWAY_PLATE / 2, length / 2),
    { color: "#4b5058" },
  );
  for (const side of [-1, 1] as const)
    builder.rod(
      side < 0 ? "rightRail" : "leftRail",
      0.04,
      AutoMovieEngineVector3.create(side * rail, handrail, 0),
      AutoMovieEngineVector3.create(side * rail, handrail, length),
      { color: "#111111" },
    );

  builder.affordance({
    id: "entryLanding",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, -LANDING / 2),
    ),
    extent: null,
    width,
    depth: LANDING,
  });
  builder.affordance({
    id: "exitLanding",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, length + LANDING / 2),
    ),
    extent: null,
    width,
    depth: LANDING,
  });
  builder.affordance({
    id: "band",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, length / 2),
    ),
    extent: null,
    width,
    depth: length,
  });
  for (const side of [-1, 1] as const)
    builder.affordance({
      id: side < 0 ? "rightHandrail" : "leftHandrail",
      kind: "handle",
      symmetry: "round",
      grip: "power",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(side * rail, handrail, length / 2),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      length,
      aperture: 0.08,
    });
  return { success: true, value: builder.build(mass) };
}
