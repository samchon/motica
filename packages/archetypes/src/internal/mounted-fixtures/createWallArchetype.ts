import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IWallBreaking } from "./IWallBreaking";
import { WALL_BANDS } from "./WALL_BANDS";
import { WALL_MASONRY_MODULE } from "./WALL_MASONRY_MODULE";
import { WALL_UNITS } from "./WALL_UNITS";
import { admitWallBreachArchetype } from "./admitWallBreachArchetype";
import { layWallMasonryArchetype } from "./layWallMasonryArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A piece of wall: a full-height wall to lean on, or a low wall to sit on,
 * vault or mantle; with a breach and its calibration, coursed in masonry whose
 * breached blocks break off.
 */
export function createWallArchetype(
  params: AutoMovieArchetypeWall.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWall.Affordance,
  AutoMovieArchetypeWall.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWall.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeWall.Dimension>(
      "wall",
      WALL_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeWall.Kind = params.kind;
  if (!Object.hasOwn(WALL_BANDS, kind)) {
    const variant = refuseArchetypeVariant(draw.archetype, "kind", kind, WALL_BANDS);
    admitWallBreachArchetype(params, undefined, undefined, errors);
    return { ...variant, errors: [...variant.errors, ...refusedArchetypeConstruction(errors).errors] };
  }
  const d: Record<AutoMovieArchetypeWall.Dimension, number> = draw.dimensions(
    WALL_BANDS[kind],
    WALL_BANDS,
  );
  const {
    height,
    length,
    thickness,
  }: Record<AutoMovieArchetypeWall.Dimension, number> = d;
  const breaking: IWallBreaking | null = admitWallBreachArchetype(
    params,
    length,
    height,
    errors,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWall.Affordance,
    AutoMovieArchetypeWall.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "concrete",
    id: params.id,
    name: kind === "full" ? "wall" : "low wall",
    draw,
  });
  const color: string = "#d8d2c4";
  // A breaking wall is coursed in masonry, each breached block a fragment; a whole one is one slab.
  const sets: AutoMovieArchetypeFracture.ISet[] =
    breaking === null
      ? []
      : layWallMasonryArchetype(
          builder,
          { length, height, thickness },
          breaking.breach,
          color,
        );
  if (breaking === null)
    builder.box(
      "wall",
      AutoMovieEngineVector3.create(length, height, thickness),
      AutoMovieEngineVector3.create(0, height / 2, 0),
      { color },
    );
  else if (sets.length === 0)
    return refusedArchetypeConstruction([createArchetypeError({
      kind: "parameter",
      archetype: "wall",
      axis: "breach",
      value: breaking.breach,
      feasible: null,
      reason:
        "no masonry block's centre lies inside the breach, so nothing would break off",
      fix: `widen or heighten the breach to hold a block's centre; blocks are ${WALL_MASONRY_MODULE.length} by ${WALL_MASONRY_MODULE.height} m in half bond from the floor`,
    })]);
  builder.affordance({
    id: "face",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height / 2, thickness / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: length,
    depth: height,
  });
  builder.affordance({
    id: "top",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, thickness / 2),
    ),
    extent: null,
    length,
  });
  if (kind === "low")
    builder.affordance({
      id: "seat",
      kind: "seat",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, height, thickness / 2),
      ),
      extent: null,
      width: length,
      depth: thickness,
    });
  if (breaking === null) return { success: true, value: builder.build(d.mass) };
  builder.fracture(sets);
  return { success: true, value: builder.build(d.mass, { outcome: { fracture: breaking.fracture } }) };
}
