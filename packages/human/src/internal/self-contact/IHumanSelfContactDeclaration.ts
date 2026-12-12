/**
 * A contact a pose is expected to make between two regions of the posed
 * Human.
 *
 * `touch` regions meet without crossing, as the lips at rest, the lid margins
 * over the globe, the tongue on the teeth and palate and the lips on the
 * teeth do. `press` regions may cross by at most
 * `AutoMovieEngineFilmTolerance.SELF`, the give of pressed skin, as flexion
 * presses the forearm on the upper arm.
 */
export interface IHumanSelfContactDeclaration {
  /** The two region names, in either order. */
  regions: readonly [string, string];

  /** Whether the regions may cross by the skin's give. */
  kind: "touch" | "press";
}
