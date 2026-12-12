import { AutoMovieEngineMath } from "@automovie/engine";

/**
 * Round the measured continuous duration outward in seconds.
 */
export function closeHumanArmPaceDuration(required: number): number {
  return AutoMovieEngineMath.adjacentFloat64(required, true);
}
