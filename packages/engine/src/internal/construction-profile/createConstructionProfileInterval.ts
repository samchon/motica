import type { IAutoMovieConstructionProfile } from "@automovie/interface";

/** Whether an interval increases, refusing overflow and collapsed clocks. */
export function createConstructionProfileInterval(value: IAutoMovieConstructionProfile.IInterval): boolean {
  const width: number = value.end - value.start;
  // Detects overflow of this code's own subtraction, not an invalid input.
  return width > 0 && width !== Infinity;
}
