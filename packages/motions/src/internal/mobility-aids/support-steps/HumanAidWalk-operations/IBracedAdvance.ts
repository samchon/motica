/** The support window and first step of a planted aid station. */
export interface IBracedAdvance {
  /** Action second at which the first step begins loading the aid. */
  start: number;

  /** Action second at which both feet reach the station. */
  end: number;

  /** The first step's duration in seconds. */
  lead: number;

  /** The aid's share of the body's weight while the steps play. */
  load: number;
}
