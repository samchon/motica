import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { IArchetypeTowedGeometryTowedSample } from "./IArchetypeTowedGeometryTowedSample";

/**
 * A towed trailer's ride. Besides the full sample of `at`, it can read just
 * the contacts asked for at any second.
 */
export interface IArchetypeTowedGeometryTowedRide<
  Id extends string,
  Dimension extends string,
> extends AutoMovieArchetypeRide.IRide<Id, Dimension> {
  /** Whether this ride declares a line by the given id. */
  hasLine(id: string): boolean;

  /**
   * The tow at one second, solved once and shared by every contact and line
   * read from it.
   *
   * @param seconds The film second.
   * @returns The sample.
   */
  geometry(seconds: number): IArchetypeTowedGeometryTowedSample<Id>;
}
