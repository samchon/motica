import type { IAutoMovieSubjectBox } from "./IAutoMovieSubjectBox";

/**
 * Declared and resident-content extents kept separate in one stated coordinate
 * basis.
 */
export interface IAutoMovieSubjectBounds {
  /** Extent the subject's authored data declares, or null when none does. */
  declared: IAutoMovieSubjectBox | null;

  /** Extent measured from resident compiled content, or null when empty. */
  content: IAutoMovieSubjectBox | null;

  /** Coordinate basis shared by both non-null boxes. */
  coordinateSpace: "model" | "world";
}
