import { AutoMovieEngineCanonicalJson } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Retain the first input admitted under each name for the current part sequence. */
export function prepareAdmitHumanInputs(
  earlier: readonly IAutoMovieMotionHumanPreparedPart[] = [],
): (name: string, part: IAutoMovieMotionHumanPreparedPart) => IAutoMovieMotionError | undefined {
  const named: Map<string, IAutoMovieMotionHumanPreparedInput> = new Map();
  for (const before of earlier)
    for (const input of before.inputs) {
      const key: string = input.name;
      if (!named.has(key)) named.set(key, input);
    }
  return (name: string, part: IAutoMovieMotionHumanPreparedPart): IAutoMovieMotionError | undefined => {
    const pending: Map<string, IAutoMovieMotionHumanPreparedInput> = new Map();
    for (const [j, input] of part.inputs.entries()) {
      const key: string = input.name;
      const other: IAutoMovieMotionHumanPreparedInput | undefined =
        named.get(key) ?? pending.get(key);
      if (other === undefined) pending.set(key, input);
      else if (
        (other.delay ?? 0) !== (input.delay ?? 0) ||
        AutoMovieEngineCanonicalJson.canonicalize(other.target) !==
          AutoMovieEngineCanonicalJson.canonicalize(input.target)
      )
        return toHumanMotionError({
          kind: "parameter",
          axis: `${name}.inputs[${j}].name`,
          value: key,
          reason: `an earlier input of the motion named "${key}" reads another frame or delay`,
          fix: "name the second input apart",
        });
    }
    for (const [key, input] of pending) named.set(key, input);
    return undefined;
  };
}
