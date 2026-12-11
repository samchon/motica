import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { searchBracketedCrossing } from "./searchBracketedCrossing";

/**
 * Close a bracket onto where a continuous reading crosses its threshold.
 *
 * `low` stays not past the threshold and `high` past it, as in bisection, until
 * the bracket is no wider than `tolerance`. Illinois false position
 * (`bracketedRoot`) narrows it first, and bisection removes the width that
 * remains. A smooth reading thus takes fewer reads than bisection to the same
 * width. `known` supplies end readings the caller already has.
 */
export function bracketedCrossing(
  props: AutoMovieEngineMath.IBracketedCrossingProps,
): AutoMovieEngineMath.IBracketedCrossingResult {
  const result: ReturnType<typeof searchBracketedCrossing<never>> = searchBracketedCrossing<never>({
    ...props,
    f: (x: number): IAutoMovieResult.ISuccess<number, never> => ({ success: true, value: props.f(x) }),
  });
  if (!result.success) throw new Error("A total crossing function cannot refuse a sample.");
  return result.value;
}
