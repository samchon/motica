import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

/** Model supplying the fixed part order, solids and flexible line records. */
export type IQuadrupedFootingSource = Pick<AutoMovieArchetype, "parts" | "convexCells" | "spans"> &
  Partial<Pick<AutoMovieArchetype, "record">>;
