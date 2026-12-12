import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { IQuadrupedTailFollow } from "../quadruped-anatomy/IQuadrupedTailFollow";

/** The adopted tail response and its prepared, time-ordered findings. */
export interface IPreparedQuadrupedTail<Id extends string, D extends string> {
  follow: IQuadrupedTailFollow<Id, D> | null | undefined;
  readFindings(
    seconds: number,
    recorded: ReadonlySet<string>,
    notice: (finding: IAutoMovieArchetypeError) => void,
  ): void;
}
