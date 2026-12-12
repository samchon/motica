import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { createBroomArchetype } from "./createBroomArchetype";
import { createFishingRodArchetype } from "./createFishingRodArchetype";
import { createForestAxeArchetype } from "./createForestAxeArchetype";
import { createMopArchetype } from "./createMopArchetype";
import { createShovelArchetype } from "./createShovelArchetype";
import { createStageAtlatlArchetype } from "./createStageAtlatlArchetype";
import { createStageSlingArchetype } from "./createStageSlingArchetype";
import { createStageSpongeRammerArchetype } from "./createStageSpongeRammerArchetype";
import { createStageTrailHandspikeArchetype } from "./createStageTrailHandspikeArchetype";
import { createStageWormArchetype } from "./createStageWormArchetype";
import { LONG_IMPLEMENT_DRAW_BANDS } from "./LONG_IMPLEMENT_DRAW_BANDS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Read a saved long implement recipe and call the producer for its kind. */
export function createLongToolArchetype(
  params: AutoMovieArchetypeLongTool.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLongTool.Affordance,
  AutoMovieArchetypeLongTool.Dimension
> {
  // The saved input spans every variant. The selected producer checks its original recipe.
  if (!Object.hasOwn(LONG_IMPLEMENT_DRAW_BANDS, params.kind))
    return refuseArchetypeVariant("longTool", "kind", params.kind, LONG_IMPLEMENT_DRAW_BANDS);
  switch (params.kind) {
    case "broom":
      return createBroomArchetype(params, seed);
    case "mop":
      return createMopArchetype(params, seed);
    case "shovel":
      return createShovelArchetype(params, seed);
    case "forestAxe":
      return createForestAxeArchetype(params, seed);
    case "fishingRod":
      return createFishingRodArchetype(params, seed);
    case "spongeRammer":
      return createStageSpongeRammerArchetype(params, seed);
    case "worm":
      return createStageWormArchetype(params, seed);
    case "trailHandspike":
      return createStageTrailHandspikeArchetype(params, seed);
    case "sling":
      return createStageSlingArchetype(params, seed);
    case "atlatl":
      return createStageAtlatlArchetype(params, seed);
  }
}
