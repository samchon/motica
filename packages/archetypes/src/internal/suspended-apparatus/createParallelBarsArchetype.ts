import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeParallelBars } from "../../gym/AutoMovieArchetypeParallelBars";
import { PARALLEL_BARS_BANDS } from "./PARALLEL_BARS_BANDS";
import { PARALLEL_BARS_SET } from "./PARALLEL_BARS_SET";
import { PARALLEL_BARS_UNITS } from "./PARALLEL_BARS_UNITS";
import { PARALLEL_BARS_UPRIGHT } from "./PARALLEL_BARS_UPRIGHT";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Two level bars side by side to bear on with the hands: gymnastics' parallel
 * bars or a gym's dip station.
 */
export function createParallelBarsArchetype(
  params: AutoMovieArchetypeParallelBars.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeParallelBars.Affordance,
  AutoMovieArchetypeParallelBars.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeParallelBars.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeParallelBars.Dimension>(
      "parallelBars",
      PARALLEL_BARS_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeParallelBars.Kind = params.kind;
  if (!Object.hasOwn(PARALLEL_BARS_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, PARALLEL_BARS_BANDS);
  const d: Record<AutoMovieArchetypeParallelBars.Dimension, number> =
    draw.dimensions(PARALLEL_BARS_BANDS[kind], PARALLEL_BARS_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const half: number = d.length / 2;
  const height: number = d.height;
  const slim: number = d.diameter / 2;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeParallelBars.Affordance,
    AutoMovieArchetypeParallelBars.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "dipStation" ? "metal" : "wood",
    id: params.id,
    name: kind === "dipStation" ? "dip station" : "parallel bars",
    draw,
  });
  for (const side of [1, -1] as const) {
    const name: string = side === 1 ? "left" : "right";
    const x: number = (side * d.spacing) / 2;
    builder.rod(
      `bar-${name}`,
      slim,
      AutoMovieEngineVector3.create(x, height, -half),
      AutoMovieEngineVector3.create(x, height, half),
      { color: "#c9a36b" },
    );
    for (const end of [1, -1] as const)
      builder.rod(
        `upright-${name}-${end === 1 ? "front" : "back"}`,
        PARALLEL_BARS_UPRIGHT,
        AutoMovieEngineVector3.create(x, 0, end * half * PARALLEL_BARS_SET),
        AutoMovieEngineVector3.create(
          x,
          height - slim,
          end * half * PARALLEL_BARS_SET,
        ),
        { color: "#5a5f66" },
      );
    builder.affordance({
      id: side === 1 ? "barLeft" : "barRight",
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, height, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      length: d.length,
      aperture: d.diameter,
    });
  }
  return { success: true, value: builder.build(d.mass) };
}
