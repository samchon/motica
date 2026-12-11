import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanLoftMesh,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanLoftMeshBand } from "../internal/loft-sampling/loft-mesh/humanLoftMeshBand";
import { humanLoftMeshCap } from "../internal/loft-sampling/loft-mesh/humanLoftMeshCap";
import { humanLoftMeshCreate } from "../internal/loft-sampling/loft-mesh/humanLoftMeshCreate";
import { humanLoftMeshFans } from "../internal/loft-sampling/loft-mesh/humanLoftMeshFans";
import { humanLoftMeshGroup } from "../internal/loft-sampling/loft-mesh/humanLoftMeshGroup";
import { humanLoftMeshNormals } from "../internal/loft-sampling/loft-mesh/humanLoftMeshNormals";
import { humanLoftMeshPosition } from "../internal/loft-sampling/loft-mesh/humanLoftMeshPosition";
import { humanLoftMeshSampled } from "../internal/loft-sampling/loft-mesh/humanLoftMeshSampled";
import { humanLoftMeshSplit } from "../internal/loft-sampling/loft-mesh/humanLoftMeshSplit";
import { humanLoftMeshVertices } from "../internal/loft-sampling/loft-mesh/humanLoftMeshVertices";
import { humanLoftMeshZipper } from "../internal/loft-sampling/loft-mesh/humanLoftMeshZipper";

/**
 * Indexed triangle emission for lofted rings.
 *
 * Vertices are only what the section functions emit: every position comes
 * from a chain evaluation or is an inherited vertex of a parent ring. This
 * module never invents coordinates; it connects rings that share one phase
 * set and closes poles with fans.
 *
 * ## Orientation
 *
 * Rings are ordered by increasing phase, which runs from the front (+X)
 * toward +Z: counter-clockwise in the (x, z) plane. For a lower ring L and
 * an upper ring U, the up direction `u = U_i - L_i` and the phase direction
 * `d = L_{i+1} - L_i` give the outward normal `u x d`. The triangles
 * `(L_i, U_i, L_{i+1})` and `(L_{i+1}, U_i, U_{i+1})` are therefore
 * counter-clockwise seen from outside, the front-face convention of the
 * viewer.
 */
export namespace AutoMovieHumanLoftMesh {
  /** Empty buffers. */
  export function create(): IAutoMovieHumanLoftMesh.IContext {
    return humanLoftMeshCreate();
  }

  /**
   * Sample a chain on its declared station grid and common phase clock.
   * Fixed F1 ports retain the exact diagonal used by the original measured
   * contour capture, including the original pole fan orientation.
   * A refused ring leaves only completed rows and their connecting bands.
   */
  export function sampled(
    chain: IAutoMovieLoftChain,
    stations: readonly number[],
    phases: number,
  ): ReturnType<typeof humanLoftMeshSampled> {
    return humanLoftMeshSampled(chain, stations, phases);
  }

  /** Append the original station-grid pole fans to the supplied mesh buffers. */
  export function fans(
    caps: IAutoMovieHumanLoftMesh.FansCaps,
    rows: number,
    phases: number,
    positions: number[],
    indices: number[],
  ): void {
    return humanLoftMeshFans(caps, rows, phases, positions, indices);
  }

  /**
   * Start a named group: triangles emitted from now on belong to it.
   *
   * Re-entering a name already used starts a new range under the same name;
   * `split` merges ranges by name.
   */
  export function group(
    context: IAutoMovieHumanLoftMesh.IContext,
    name: string,
  ): void {
    return humanLoftMeshGroup(context, name);
  }

  /**
   * Split the mesh into one piece per group name.
   *
   * Vertices shared by two groups are duplicated, each copy keeping the
   * normal computed on the whole mesh, so the pieces render without a
   * shading seam where they meet.
   *
   * @param context Mesh with groups.
   * @param normals Unit normals of the whole mesh, from {@link normals}.
   * @param coordinates Loft coordinates of the whole mesh, three per vertex.
   */
  export function split(
    context: IAutoMovieHumanLoftMesh.IContext,
    normals: readonly number[],
    coordinates: readonly number[],
  ): IAutoMovieHumanLoftMesh.IPiece[] {
    return humanLoftMeshSplit(context, normals, coordinates);
  }

  /**
   * Append points and return their vertex indices in order.
   *
   * @param context Buffers to grow.
   * @param points World points `[x, y, z]` in mm.
   */
  export function vertices(
    context: IAutoMovieHumanLoftMesh.IContext,
    points: IAutoMovieHumanLoftMesh.VerticesPoints,
  ): number[] {
    return humanLoftMeshVertices(context, points);
  }

  /** World position of one vertex. */
  export function position(
    context: IAutoMovieHumanLoftMesh.IContext,
    index: number,
  ): AutoMovieVector3Tuple {
    return humanLoftMeshPosition(context, index);
  }

  /**
   * Connect two cyclic rings of equal length whose i-th vertices correspond.
   *
   * @param context Buffers to grow.
   * @param lower Ring at the lower height.
   * @param upper Ring at the higher height, same phase set as `lower`.
   */
  export function band(
    context: IAutoMovieHumanLoftMesh.IContext,
    lower: readonly number[],
    upper: readonly number[],
  ): void {
    return humanLoftMeshBand(context, lower, upper);
  }

  /**
   * Connect two cyclic rings of one chain that carry different phase sets.
   *
   * Both rings follow the same chain correspondence, so their vertices can
   * be merged by phase: walking both rings in increasing phase, each step
   * advances the ring whose next vertex has the smaller phase and emits one
   * triangle. The result is the zipper band used where a child chain leaves
   * the vertices it inherited from its parent for its own phase set, so
   * vertex density follows each chain's size rather than its ancestry.
   *
   * Phases are reduced modulo 2pi; each ring must be monotone in phase
   * along its vertex order, as both correspondence rules produce.
   *
   * @param context Buffers to grow.
   * @param lower Lower ring vertices.
   * @param lowerPhases Phase of each lower vertex in radians.
   * @param upper Upper ring vertices.
   * @param upperPhases Phase of each upper vertex in radians.
   */
  export function zipper(
    context: IAutoMovieHumanLoftMesh.IContext,
    lower: readonly number[],
    lowerPhases: readonly number[],
    upper: readonly number[],
    upperPhases: readonly number[],
  ): void {
    return humanLoftMeshZipper(context, lower, lowerPhases, upper, upperPhases);
  }

  /**
   * Close a ring with a fan to a pole vertex.
   *
   * A bottom pole faces -Y, so its triangles run `(apex, r_i, r_{i+1})`;
   * a top pole faces +Y and reverses them.
   *
   * @param context Buffers to grow.
   * @param ring Ring to close.
   * @param apex Pole vertex index.
   * @param top Whether the pole closes the ring from above.
   */
  export function cap(
    context: IAutoMovieHumanLoftMesh.IContext,
    ring: readonly number[],
    apex: number,
    top: boolean,
  ): void {
    return humanLoftMeshCap(context, ring, apex, top);
  }

  /**
   * Area-weighted vertex normals of the emitted triangles.
   *
   * Each triangle adds its unnormalized cross product, whose length is twice
   * its area, to its three vertices. Rings shared at branch events are one
   * set of vertices, so the normals there average both sides of the join
   * instead of showing a shading seam.
   */
  export function normals(context: IAutoMovieHumanLoftMesh.IContext): number[] {
    return humanLoftMeshNormals(context);
  }
}
