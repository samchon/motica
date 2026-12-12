import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit and retain the feet needed to bear at the displayed entry. */
export function admitHumanEntryPlanted(
  context: IAutoMovieMotionHumanActionContext,
  sides: readonly AutoMovieHumanSide[] = ["left", "right"],
): IAutoMovieResult<readonly AutoMovieHumanSide[], IAutoMovieMotionError, null> {
  const off: AutoMovieHumanSide[] = sides.filter(
    (side: AutoMovieHumanSide): boolean =>
      side === "left"
        ? !context.entry.feet.left.planted
        : !context.entry.feet.right.planted,
  );
  if (off.length === 0) return { success: true, value: sides };
  return refuseHumanMotion({
    kind: "base",
    axis: "base",
    value: off,
    feasible: {
      kind: "alternatives",
      values: [`${sides.join(" and ")} planted`],
    },
    reason: `the ${off.join(" and ")} foot bears nothing as the act starts`,
    fix: `plant the ${off.join(" and ")} foot before the act`,
  }, context.offset, context.entry.posture.root);
}
