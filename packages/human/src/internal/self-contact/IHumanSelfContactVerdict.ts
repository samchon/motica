import type { IHumanSelfContactPair } from "./IHumanSelfContactPair";

/** How one region pair of a pose stands against the pose's declarations. */
export interface IHumanSelfContactVerdict {
  /** The two region names, as measured or as declared. */
  regions: readonly [string, string];

  /** The pair's measurement; `null` when a declared pair never met. */
  pair: IHumanSelfContactPair | null;

  /** The declared kind, or `null` for an undeclared pair. */
  declared: "touch" | "press" | null;

  /**
   * `declared` for a declared pair within its kind; `defect` for a crossing
   * no declaration admits or a press deeper than
   * `AutoMovieEngineFilmTolerance.SELF`; `contact` for undeclared regions
   * that touch without crossing; `apart` for a declared pair that never met.
   */
  verdict: "declared" | "defect" | "contact" | "apart";
}
