import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";

/** A draw session's seed, fixed inputs, values and provenance. */
export interface IArchetypeDrawState<Dimension extends string> {
  readonly units: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  >;
  readonly root: string | null;
  readonly fixed: Readonly<Partial<Record<Dimension, number | undefined>>>;
  readonly errors: IAutoMovieArchetypeError[] | undefined;
  readonly values: Partial<Record<Dimension, number>>;
  readonly bands: Partial<Record<Dimension, IAutoMovieArchetypeBand>>;
  readonly models: Record<string, string>;
  readonly figures: Partial<Record<Dimension, string>>;
  readonly given: Partial<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  >;
}
