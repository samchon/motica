import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageStockBowProp } from "../../weapons/AutoMovieArchetypeStageStockBowProp";
import { buildCrossbow } from "../stage-mechanisms/buildCrossbow";
import { buildStageBowConstruction } from "./buildStageBowConstruction";

/** Stock-mounted bow silhouette for screen staging. */
export function createStageStockBowPropArchetype(
  params: AutoMovieArchetypeStageStockBowProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageStockBowProp.Affordance,
  AutoMovieArchetypeStageStockBowProp.Dimension
> {
  return buildStageBowConstruction("crossbow", params, seed, buildCrossbow);
}
