import type {
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPartRefusal } from "./IHumanPartRefusal";


/**
 * Refuse two parts that end the motion on different bases.
 */
export function admitHumanBases(parts: readonly IAutoMovieMotionHumanPreparedPart[]): IHumanPartRefusal | undefined {
  let base: string | undefined;
  for (const [i, part] of parts.entries()) {
    if (part.ends === undefined) continue;
    const ended: string = JSON.stringify(part.ends);
    if (base !== undefined && ended !== base)
      return { part: i + 1, finding: toHumanMotionError({
        kind: "parameter",
        axis: `parts[${i}].ends`,
        value: part.ends,
        reason: `two parts end the motion on different bases, ${base} and ${ended}`,
        fix: "end the motion on one base, or set the body down in a motion of its own",
      }) };
    base = ended;
  }
  return undefined;
}
