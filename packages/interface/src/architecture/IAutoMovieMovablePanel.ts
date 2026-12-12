import type { IAutoMovieTravelMotion } from "./IAutoMovieTravelMotion";

/**
 * One member that travels on a single degree of freedom.
 *
 * The panel drives a visible element, and that element's own local transform is
 * its rest pose, so a panel adds motion to the hierarchy rather than a second
 * way of placing the same thing. Both the axis and the pivot are written in the
 * element's own local frame, and the leaf occupies the element-local rectangle
 * from the origin to `(width, height)` in that frame's XY plane: a hinge at the
 * local origin with the leaf running along `+X` is therefore the natural way to
 * author a door, and the swept envelope is measured from exactly that
 * rectangle.
 *
 * When the opening states a profile on a host face, that rectangle at rest,
 * projected into the face's own plane, must lie inside the straight hull of the
 * opening's void. One element carries one displacement, so no other panel or
 * carriage in the work may drive it.
 */
export interface IAutoMovieMovablePanel {
  /** Stable, non-blank panel identity, unique within the opening. */
  id: string;

  /**
   * Visible element this panel drives; its local transform is the rest pose.
   *
   * It is the opening's own {@link IAutoMovieBuiltOpening.fill} or an element
   * below it, so a panel can only move part of the thing that fills the hole.
   */
  element: string;

  /**
   * Finite positive leaf extent along the element's local X, in metres.
   *
   * @exclusiveMinimum 0
   */
  width: number;

  /**
   * Finite positive leaf extent along the element's local Y, in metres.
   *
   * @exclusiveMinimum 0
   */
  height: number;

  /** The one degree of freedom this panel travels on. */
  motion: IAutoMovieTravelMotion;
}
