import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeJerseyBarrier } from "../../architecture/AutoMovieArchetypeJerseyBarrier";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";

import { beginObstacleDraw } from "../mounted-fixtures/beginObstacleDraw";
import { ledgeObstacleDraw } from "../mounted-fixtures/ledgeObstacleDraw";
import { JERSEY_BARRIER_LOWER_FACE } from "./JERSEY_BARRIER_LOWER_FACE";

/**
 * A concrete road barrier with its base, upper face and front edge retained for
 * crossing checks.
 */
export function createJerseyBarrierArchetype(
  params: AutoMovieArchetypeJerseyBarrier.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeJerseyBarrier.Affordance,
  AutoMovieArchetypeJerseyBarrier.Dimension
> {
  const admitted = beginObstacleDraw<AutoMovieArchetypeJerseyBarrier.Affordance>(
    "jerseyBarrier",
    "concrete barrier",
    "concrete",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const base: number = d.width!;
  const curb: number = d.curb!;
  const lower: number = d.lowerFace!;
  const upper: number = d.height! - curb - lower;
  const top: number = d.top!;
  const middle: number =
    base -
    (2 * lower) /
      Math.tan(
        JERSEY_BARRIER_LOWER_FACE * AutoMovieArchetypeUnits.DEGREE,
      );
  const centre: number = base / 2;
  builder.box(
    "curb",
    AutoMovieEngineVector3.create(length, curb, base),
    AutoMovieEngineVector3.create(0, curb / 2, centre),
    {
      color: "#b5b2aa",
    },
  );
  builder.box(
    "lower",
    AutoMovieEngineVector3.create(length, lower, (base + middle) / 2),
    AutoMovieEngineVector3.create(0, curb + lower / 2, centre),
    {
      color: "#b5b2aa",
    },
  );
  builder.box(
    "upper",
    AutoMovieEngineVector3.create(length, upper, top),
    AutoMovieEngineVector3.create(0, curb + lower + upper / 2, centre),
    {
      color: "#b5b2aa",
    },
  );
  ledgeObstacleDraw(builder, d.height!, length, top, centre);
  return { success: true, value: builder.build(d.massPerMetre! * d.length!) };
}
