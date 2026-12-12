import type {
  IAutoMovieHumanBodySurfacePhases,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_PHASES_WEB_REFINE } from "../internal/body-surface/body-surface-phases/HUMAN_BODY_SURFACE_PHASES_WEB_REFINE";
import { humanBodySurfacePhasesArcVertices } from "../internal/body-surface/body-surface-phases/humanBodySurfacePhasesArcVertices";
import { humanBodySurfacePhasesInheritedPhases } from "../internal/body-surface/body-surface-phases/humanBodySurfacePhasesInheritedPhases";
import { humanBodySurfacePhasesOwnPhases } from "../internal/body-surface/body-surface-phases/humanBodySurfacePhasesOwnPhases";
import { humanBodySurfacePhasesWebPhases } from "../internal/body-surface/body-surface-phases/humanBodySurfacePhasesWebPhases";

/** The phases a chain's rings are sampled at: its own rings' phases, refined beside a web, and the phases a child inherits from its parent's contact ring, with the arc vertices they share. */
export namespace AutoMovieHumanBodySurfacePhases {
  /**
   * A chain's own ring phases: uniform samples plus the pinch phases of the
   * events it parents, so every arc of those events falls on vertices.
   */
  export function ownPhases(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
  ): ReturnType<typeof humanBodySurfacePhasesOwnPhases> {
    return humanBodySurfacePhasesOwnPhases(context, target);
  }

  /**
   * Phases a parent's ring takes about the pinches of its webs: at distances
   * along the ring growing as the square of their count, `WEB_REFINE k^2` of
   * the web's margin radius, up to the ring's own spacing. A web's columns
   * cross its crest's row at the square root of that distance
   * ({@link AutoMovieHumanBodyWeb}), so they pass the crest at even steps
   * instead of leaving cells there as wide as the ring's spacing.
   */
  export function webPhases(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    spacing: number,
  ): ReturnType<typeof humanBodySurfacePhasesWebPhases> {
    return humanBodySurfacePhasesWebPhases(context, target, spacing);
  }

  /** First distance of a web's own phase from its pinch, in its margin's radius. */
  export const WEB_REFINE = HUMAN_BODY_SURFACE_PHASES_WEB_REFINE;

  /**
   * Phases of inherited ring vertices on the chain's own end section.
   *
   * Each vertex takes the phase of its nearest point on the section the chain
   * itself evaluates at the inheriting end (a dense scan refined on the two
   * neighbouring chords), so the inherited ring is parametrized exactly as
   * the chain's own rings, whatever rule or matching fitted them. Phases are
   * then made to increase along the ring order, which the zipper requires.
   */
  export function inheritedPhases(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    station: number,
    ring: readonly number[],
  ): ReturnType<typeof humanBodySurfacePhasesInheritedPhases> {
    return humanBodySurfacePhasesInheritedPhases(
      context,
      target,
      station,
      ring,
    );
  }

  /** Ring vertices whose phases lie on a forward arc, inclusive, in ring order. */
  export function arcVertices(
    ring: readonly number[],
    phases: readonly number[],
    arc: IAutoMovieHumanBodySurfacePhases.ArcVerticesArc,
  ): number[] {
    return humanBodySurfacePhasesArcVertices(ring, phases, arc);
  }
}
