import type {
  IAutoMovieResult,
  IAutoMovieSolidBlendChain,
  IAutoMovieSolidBody,
  IAutoMovieSolidClip,
  IAutoMovieSolidCycle,
  IAutoMovieSolidRail,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { SOLID_CLIP_BISECTIONS } from "../internal/solid-rail/SOLID_CLIP_BISECTIONS";
import { SOLID_CLIP_CROSSING } from "../internal/solid-rail/SOLID_CLIP_CROSSING";
import { SOLID_CLIP_SIDE } from "../internal/solid-rail/SOLID_CLIP_SIDE";
import { SOLID_CLIP_SNAP } from "../internal/solid-rail/SOLID_CLIP_SNAP";
import { solidClipRail } from "../internal/solid-rail/solidClipRail";
import { solidClipTrim } from "../internal/solid-rail/solidClipTrim";

/**
 * A host rail laid onto the faces of a body: its points with the crossings
 * between faces, and each face it runs over trimmed by it.
 *
 * The rail is read at the blend's columns; where two neighbouring columns lie
 * on different faces, the crossing between them is placed by bisection of the
 * curve's parameter on the face the rail lies on, and is one vertex of both
 * faces. A rail on one face adds its loop to that face. A rail over several
 * faces is cut into runs, each from the crossing it enters a face by to the
 * crossing it leaves by; both crossings lie on one cycle of that face (the
 * boundary it shares with the faces the rail came from and goes to). The cycle
 * is split at them, and of its two arcs the one on the side the rail removes
 * (toward the curve, against the rail's offset direction) is replaced by the
 * run: of the two cycles the arcs make with the run, the one that keeps a point
 * just past the rail and removes a point just before it (the clipping of one
 * boundary by another of Weiler and Atherton, Hidden surface removal using
 * polygon area sorting, SIGGRAPH 1977). Where both do, as when the run stands
 * outside a hole it starts and ends on, the one that still removes everything
 * the cycle removed is kept: a cut only takes more of a face away. The rebuilt
 * cycle's arc keeps the exact boundary each of its segments lay on, and the
 * run's segments are chords (`ICycle.segments`).
 */
export namespace AutoMovieEngineSolidClip {
  /**
   * Maximum crossing halvings; a null rail may end the search earlier once the
   * bracket is at most a millionth of a column.
   */
  export const BISECTIONS: number = SOLID_CLIP_BISECTIONS;

  /**
   * World slack of a crossing placed across a stretch where the rail settles on
   * neither face, mm: a hundredth of a millimetre, a hundredth of the chord
   * tolerance a skin is drawn at. The crossing is placed when the rail's last
   * point on one face and its first on the next stand within it of each other,
   * or each within it of the shared boundary's chord beyond the boundary's own
   * sagitta (`seam`).
   */
  export const CROSSING: number = SOLID_CLIP_CROSSING;

  /**
   * Largest chart distance from a crossing to the trim it is placed into, as a
   * share of one plus its coordinates' magnitudes, for the crossing to be moved
   * onto the trim: rounding, a few thousand units in the last place, never a
   * crossing that truly stands off it.
   */
  export const SNAP: number = SOLID_CLIP_SNAP;

  /**
   * Local side-probe distance is a quarter of neighbouring world spacing in the
   * unit-world-speed chart direction; this relative sampling choice is not a
   * global curved-cell bound.
   */
  export const SIDE: number = SOLID_CLIP_SIDE;

  /**
   * The host rail's points with the crossings between faces, each a vertex of
   * the body's mesh.
   *
   * @param body The body.
   * @param join The join.
   * @param blend Its published blend.
   * @param index The body face of each atlas face the join was traced on.
   * @param count The blend's columns.
   * @returns The points in rail order, or where a crossing's rail fails.
   */
  export function rail(
    body: IAutoMovieSolidBody.IBody,
    join: IJoin,
    blend: IColumns,
    index: number[],
    count: number,
  ): IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> {
    return solidClipRail(body, join, blend, index, count);
  }

  /**
   * Trim every face a host rail runs over.
   *
   * @param body The body; its cycles change in place.
   * @param rail The rail's points.
   * @param blend The blend face's index.
   * @param kind The rail's kind on a single face
   *   (`IAutoMovieSolidBlendChain.IBlend.host.kind`).
   * @param exact Correspondence for a rail on one owning face.
   * @returns Null, or why a face could not be trimmed.
   */
  export function trim(
    body: IAutoMovieSolidBody.IBody,
    rail: IAutoMovieSolidClip.IRailPoint[],
    blend: number,
    kind: IAutoMovieSolidCycle.ICycle["kind"],
    exact?: IAutoMovieSolidCycle.IExact,
  ): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
    return solidClipTrim(body, rail, blend, kind, exact);
  }

  /** The column data {@link rail} reads from a blend. */
  export interface IColumns extends Pick<
    IAutoMovieSolidBlendChain.IBlend,
    "across" | "seed"
  > {
    /** The columns' host chart and optional atlas face indices. */
    host: Pick<IAutoMovieSolidBlendChain.IBlend["host"], "chart" | "faces">;
  }

  /** The original host face and its chart and world positions at a rail read. */
  export type ISample = Pick<
    IAutoMovieSolidRail.IRail,
    "hostFace" | "host" | "hostPoint"
  >;

  /** The join {@link rail} reads to settle a crossing between two columns. */
  export interface IJoin {
    /**
     * Read the rail at a curve parameter.
     *
     * @param t The curve parameter, radians.
     * @returns The rail's host sample, with a successful null where the local solve has no rail.
     */
    rail(t: number): IAutoMovieResult<ISample | null, IAutoMovieGeometryError, null>;
  }
}
