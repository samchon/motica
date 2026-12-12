import { AutoMovieArchetypeInfant } from "@automovie/archetypes";
import type { IAutoMovieMotionHumanObject } from "@automovie/interface";
import { requireArchetypeFixture } from "../../requireArchetypeFixture";

/** The stock swaddled infant, with its seat, nape and back sites. */
export function stockInfant(): IAutoMovieMotionHumanObject.IModel {
  return requireArchetypeFixture(AutoMovieArchetypeInfant.create());
}
