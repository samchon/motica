import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";


/**
 * Refuse a weapon named as an earlier one of the motion.
 */
export function admitHumanWeapons(
  name: string,
  part: IAutoMovieMotionHumanPreparedPart,
  earlier: readonly IAutoMovieMotionHumanPreparedPart[],
): IAutoMovieMotionError | undefined {
  const named = new Set(earlier.flatMap((before) => before.weapons.map(({ id }) => id)));
  for (const [j, weapon] of part.weapons.entries()) {
    if (named.has(weapon.id))
      return toHumanMotionError({
        kind: "parameter",
        axis: `${name}.weapons[${j}].id`,
        value: weapon.id,
        reason: `an earlier weapon of the motion is named "${weapon.id}" too`,
        fix: "give each weapon of the motion its own name",
      });
    named.add(weapon.id);
  }
  return undefined;
}
