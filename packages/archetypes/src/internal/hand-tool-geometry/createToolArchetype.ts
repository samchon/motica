import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTool } from "../../props/AutoMovieArchetypeTool";
import { createForkArchetype } from "./createForkArchetype";
import { createHammerArchetype } from "./createHammerArchetype";
import { createHandSawArchetype } from "./createHandSawArchetype";
import { createLadleArchetype } from "./createLadleArchetype";
import { createScrewdriverArchetype } from "./createScrewdriverArchetype";
import { createSpoonArchetype } from "./createSpoonArchetype";
import { createStagePrimingWireArchetype } from "./createStagePrimingWireArchetype";
import { createTableKnifeArchetype } from "./createTableKnifeArchetype";
import { HAND_TOOL_DRAW_BANDS } from "./HAND_TOOL_DRAW_BANDS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Read a saved tool recipe and call the producer for its kind. */
export function createToolArchetype(
  params: AutoMovieArchetypeTool.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTool.Affordance,
  AutoMovieArchetypeTool.Dimension
> {
  // The saved input spans every variant. The selected producer checks its original recipe.
  if (!Object.hasOwn(HAND_TOOL_DRAW_BANDS, params.kind))
    return refuseArchetypeVariant("tool", "kind", params.kind, HAND_TOOL_DRAW_BANDS);
  switch (params.kind) {
    case "hammer":
      return createHammerArchetype(params, seed);
    case "saw":
      return createHandSawArchetype(params, seed);
    case "screwdriver":
      return createScrewdriverArchetype(params, seed);
    case "spoon":
      return createSpoonArchetype(params, seed);
    case "fork":
      return createForkArchetype(params, seed);
    case "ladle":
      return createLadleArchetype(params, seed);
    case "knife":
      return createTableKnifeArchetype(params, seed);
    case "primingWire":
      return createStagePrimingWireArchetype(params, seed);
  }
}
