import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanTrunkBuild,
} from "@automovie/interface";

/**
 * A left law on the right side (J6): the target and up reflected in the
 * median plane; the edges keep their lateral and medial naming.
 * Parameter law: The left side's law.
 * Returns: The right side's.
 */
export function mirrorHumanTrunkMass(
  law: IAutoMovieHumanTrunkBuild.IMassLaw,
): IAutoMovieHumanTrunkBuild.IMassLaw {
  function flip(p: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
    return [p[0], p[1], -p[2]];
  }
  return { ...law, target: flip(law.target), up: flip(law.up) };
}
