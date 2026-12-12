import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

/** Read an articulation with its model findings and retained pose. */
export function readHumanObjectArticulation(
  prop: Pick<IAutoMovieMotionHumanProp, "articulate">,
  state: Readonly<Record<string, number>>,
): IAutoMovieMotionHumanProp.ArticulationResult {
  const authored = prop.articulate!(state);
  return "success" in authored ? authored : { success: true, value: authored };
}
