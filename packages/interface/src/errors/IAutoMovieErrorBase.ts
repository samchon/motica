import type { IAutoMovieErrorLocation } from "./IAutoMovieErrorLocation";

/** Common fields shared by each SDK error domain. */
export interface IAutoMovieErrorBase<
  Domain extends string = string,
  Kind extends string = string,
> {
  /** Domain whose public operation produced this finding. */
  readonly domain: Domain;

  /** Category of finding within that domain. */
  readonly kind: Kind;

  /** Whether realization failed or completed with a plausibility concern. */
  readonly severity: "error" | "warning";

  /** Input path or named axis the author can change. */
  readonly path: string;

  /** The authored input or measurement that produced the finding. */
  readonly value: unknown;

  /** The condition the operation requires. */
  readonly expected: string;

  /** Why the supplied value or composition missed that condition. */
  readonly reason: string;

  /** An actionable correction for the author. */
  readonly fix: string;

  /** Film address when the producer can identify where to inspect the finding. */
  readonly location?: IAutoMovieErrorLocation;
}
