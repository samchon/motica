import type {
  IAutoMovieModel,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { preparePlacedPartBoxes } from "./preparePlacedPartBoxes";

export function placedPartBoxes(
  model: IAutoMovieModel | undefined,
  world: number[],
): IAutoMovieSubjectBox[] {
  return preparePlacedPartBoxes(model, true).value!(world);
}
