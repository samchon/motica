import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieTransform } from "@automovie/interface";

import type { IArchetypeTowedLineTail } from "./IArchetypeTowedLineTail";

/*
 * The contact geometry returned by a towed ride sample.
 */
/**
 * A towed ride read at one second: the trailer's placement, and the contact
 * frames and line ends asked for, without laying every line.
 */
export interface IArchetypeTowedGeometryTowedSample<Id extends string> {
  /** The trailer root's world placement at that second. */
  readonly placement: IAutoMovieTransform;

  /**
   * One of the trailer's contacts in world space.
   *
   * @param id The contact's id; an id the trailer lacks is refused as the
   *   trailer's own `affordance` refuses it.
   * @returns The contact's world frame.
   */
  frame(id: Id): IAutoMovieTransform;

  /**
   * The last segment of one of the ride's lines, such as the part of a
   * driving line that reaches the driver's hand.
   *
   * @param id The line's id.
   * @returns The segment's two world points in the line's order, or undefined
   *   for an id no line has. A declared line missing at this second returns
   *   the source observations and no segment.
   */
  tail(id: string): IAutoMovieResult<
    IArchetypeTowedLineTail | undefined,
    IAutoMovieArchetypeError,
    IArchetypeTowedLineTail | null
  >;
}
