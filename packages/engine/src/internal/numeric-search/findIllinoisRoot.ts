import type { IAutoMovieRootSearch } from "@automovie/interface";

import { searchIllinoisRoot } from "./searchIllinoisRoot";

/** Find a bracketed root of a total function, or null without a sign change. */
export function findIllinoisRoot(
  f: (x: number) => number,
  a: number,
  b: number,
  tolerance: number,
  iterations: number,
): number | null {
  // A total function cannot report an evaluation failure.
  const found: IAutoMovieRootSearch = searchIllinoisRoot(
    f,
    a,
    b,
    tolerance,
    iterations,
  );
  return typeof found.value === "number" ? found.value : null;
}
