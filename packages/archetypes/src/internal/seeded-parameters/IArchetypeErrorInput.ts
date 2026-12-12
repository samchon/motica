import type { IAutoMovieArchetypeError } from "@automovie/interface";

/** The authored or measured facts of an archetype finding. */
export interface IArchetypeErrorInput extends Omit<
  IAutoMovieArchetypeError,
  "domain" | "severity" | "path" | "expected" | "feasible"
> {
  /** Input path when the finding uses a different address from its axis. */
  readonly path?: string;

  /** Accepted inputs when a range or list can be provided. */
  readonly feasible?: IAutoMovieArchetypeError["feasible"];
}
