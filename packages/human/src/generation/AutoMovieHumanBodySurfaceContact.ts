import type {
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanConstructionPath,
  IAutoMovieHumanSurfaceContext,
} from "@automovie/interface";

import { humanBodySurfaceContact } from "../internal/body-surface/body-surface-contact/humanBodySurfaceContact";
import { humanBodySurfaceContactHeld } from "../internal/body-surface/body-surface-contact/humanBodySurfaceContactHeld";

/** Each parent's contact rings, evaluated once with their pinch phases and shared with the children by vertex index, the webs they carry and the vertices they pin. */
export namespace AutoMovieHumanBodySurfaceContact {
  /**
   * Generate an event's contact ring from its parent and hand out its arcs.
   *
   * The parent's end boundary becomes the whole ring; each child's adjacent
   * end becomes the vertices on its arcs, in ring order. Two children that part
   * at two pinches close across the same span between them, the crotch. Left
   * without vertices every band of both would fan onto its two ends, which
   * shades as a row of dents, so the span takes vertices at the ring's own
   * spacing, shared by both.
   *
   * An event marked as webs (`web`) does not hand out arcs: its children start
   * from their own sections past the webs, and the skin from the ring to those
   * sections, a saddle at every web, is built here by
   * {@link AutoMovieHumanBodyWeb}, each child's end being its own section's
   * vertices in ring order.
   */
  export function contact(
    context: IAutoMovieHumanSurfaceContext,
    event: IAutoMovieHumanBranchEvent,
    emitted: IEmitted,
  ): ReturnType<typeof humanBodySurfaceContact> {
    return humanBodySurfaceContact(context, event, emitted);
  }

  /** Construction paths and slit pinches emitted by this body build. */
  export interface IEmitted {
    /** The construction paths emitted, appended to by each call. */
    webs: IAutoMovieHumanConstructionPath[];

    /** The slit pinches emitted, appended to by each call. */
    pinned: Set<number>;
  }

  /**
   * Normals with every slit pinch on its faces' own normal. A pinch lies on
   * the parent and on both children, where the skin turns, so the parent's
   * surface normal it would otherwise take stood up to 37 degrees off its
   * faces on f1 and m2 (the crotch's front 22 to 23). Applied after the ring
   * blend only: a neighbour on the smooth parent averaged with a pinch's
   * crease normal stood 38 degrees off its own surface behind the crotch.
   */
  export function held(
    pinned: ReadonlySet<number>,
    faces: readonly number[],
    normals: number[],
  ): number[] {
    return humanBodySurfaceContactHeld(pinned, faces, normals);
  }
}
