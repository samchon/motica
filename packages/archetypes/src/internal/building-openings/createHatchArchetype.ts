import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeHatch } from "../../architecture/AutoMovieArchetypeHatch";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { HATCH_BANDS } from "./HATCH_BANDS";
import { HATCH_DATA_HATCH } from "./HATCH_DATA_HATCH";
import { HATCH_UNITS } from "./HATCH_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a steel roof hatch with its curb at model Y zero. */
export function createHatchArchetype(
  params: AutoMovieArchetypeHatch.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHatch.Affordance,
  AutoMovieArchetypeHatch.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHatch.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHatch.Dimension>(
      "hatch",
      HATCH_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeHatch.Dimension, number> =
    draw.dimensions(HATCH_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHatch.Affordance,
    AutoMovieArchetypeHatch.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "roof hatch",
    draw,
  });
  const red: string = "#8c3b22";
  const outerX: number =
    HATCH_DATA_HATCH.length +
    2 * HATCH_DATA_HATCH.wall;
  for (const [id, z] of [
    [
      "curb-ladder",
      HATCH_DATA_HATCH.width / 2 +
        HATCH_DATA_HATCH.wall / 2,
    ],
    [
      "curb-hinge",
      -(
        HATCH_DATA_HATCH.width / 2 +
        HATCH_DATA_HATCH.wall / 2
      ),
    ],
  ] as const)
    builder.box(
      id,
      AutoMovieEngineVector3.create(
        outerX,
        HATCH_DATA_HATCH.curb,
        HATCH_DATA_HATCH.wall,
      ),
      AutoMovieEngineVector3.create(
        0,
        HATCH_DATA_HATCH.curb / 2,
        z,
      ),
      { color: red },
    );
  for (const [id, x] of [
    [
      "curb-left",
      HATCH_DATA_HATCH.length / 2 +
        HATCH_DATA_HATCH.wall / 2,
    ],
    [
      "curb-right",
      -(
        HATCH_DATA_HATCH.length / 2 +
        HATCH_DATA_HATCH.wall / 2
      ),
    ],
  ] as const)
    builder.box(
      id,
      AutoMovieEngineVector3.create(
        HATCH_DATA_HATCH.wall,
        HATCH_DATA_HATCH.curb,
        HATCH_DATA_HATCH.width,
      ),
      AutoMovieEngineVector3.create(
        x,
        HATCH_DATA_HATCH.curb / 2,
        0,
      ),
      { color: red },
    );
  builder.box(
    "cover",
    AutoMovieEngineVector3.create(
      outerX,
      HATCH_DATA_HATCH.cover,
      HATCH_DATA_HATCH.width +
        2 * HATCH_DATA_HATCH.wall,
    ),
    AutoMovieEngineVector3.create(
      0,
      HATCH_DATA_HATCH.curb +
        HATCH_DATA_HATCH.cover / 2,
      0,
    ),
    { color: red },
  );
  builder.affordance({
    id: "hinge",
    kind: "hinge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        HATCH_DATA_HATCH.curb,
        -(
          HATCH_DATA_HATCH.width / 2 +
          HATCH_DATA_HATCH.wall
        ),
      ),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    travel: HATCH_DATA_HATCH.swing,
    parts: ["cover"],
  });
  builder.affordance({
    id: "push",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, HATCH_DATA_HATCH.curb, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: HATCH_DATA_HATCH.length,
    depth: HATCH_DATA_HATCH.width,
    rides: "hinge",
  });
  builder.affordance({
    id: "opening",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        HATCH_DATA_HATCH.curb,
        HATCH_DATA_HATCH.width / 2,
      ),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: HATCH_DATA_HATCH.length,
    height: HATCH_DATA_HATCH.width,
  });
  return { success: true, value: builder.build(d.mass) };
}
