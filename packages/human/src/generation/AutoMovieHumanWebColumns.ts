import type {
  IAutoMovieHumanWebCrests,
  IAutoMovieHumanWebInput,
} from "@automovie/interface";

import { humanWebColumnsOf } from "../internal/attachment/web-columns/humanWebColumnsOf";

/**
 * The second stage of a web's build: every child's columns, and how many rows
 * they are drawn in. A column runs from one vertex of the parent's ring to its
 * child's section; each child owns the columns of its arcs and they arrive on
 * its section in proportion to their length along the arc, and each web's two
 * pinch columns are its margin. The rows follow the ring's spacing, the
 * margin's radius and the deepest column.
 */
export namespace AutoMovieHumanWebColumns {
  /** Draw every child's columns and count the rows.
   *
   * @param input What the web needs from the surface being built.
   * @param crests The first stage's webs and the parent's end ring. */
  export function of(
    input: IAutoMovieHumanWebInput,
    crests: IAutoMovieHumanWebCrests,
  ): ReturnType<typeof humanWebColumnsOf> {
    return humanWebColumnsOf(input, crests);
  }
}
