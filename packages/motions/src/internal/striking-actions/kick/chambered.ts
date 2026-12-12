import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

/**
 * The leg a kick entered by redirect drives on with: the one its interrupted
 * kick lifted, whose foot is off the floor at the entry. With neither foot
 * planted (the support turned up on its ball), the higher; with both planted
 * (the kick cut before its foot left), none.
 */
export function chambered(
  context: IAutoMovieMotionHumanActionContext,
): AutoMovieHumanSide | undefined {
  const { left, right } = context.entry.feet;
  if (left.planted !== right.planted) return left.planted ? "right" : "left";
  if (left.planted) return undefined;
  return left.ankle.y >= right.ankle.y ? "left" : "right";
}
