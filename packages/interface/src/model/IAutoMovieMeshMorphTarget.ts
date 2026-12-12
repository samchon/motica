import type { IAutoMovieMorphTargetDriver } from "./IAutoMovieMorphTargetDriver";

/**
 * One morph target of a mesh: per-vertex displacements added to the rest
 * geometry in proportion to the target's weight, before skinning (glTF morph
 * targets with relative deltas).
 *
 * The weight comes from an expression, which writes it by name, or from
 * `driver`, which follows the pose. Deformed position is `p + sum(w_t *
 * positions_t)` and normal `n + sum(w_t * normals_t)`, then skinned.
 *
 * A target stores its deltas densely, one triple per mesh vertex, or sparsely
 * as a glTF 2.0 sparse accessor does: `indices` lists the moved vertices in
 * strictly increasing order and each delta array holds one triple per index,
 * every other vertex moving by zero.
 */
export interface IAutoMovieMeshMorphTarget {
  /**
   * Nonempty name, unique within the mesh. Expressions write ARKit channel and
   * preset names, matching exactly first and then ignoring case.
   */
  name: string;

  /**
   * Vertices the deltas belong to, strictly increasing integers in
   * `[0, vertexCount)`; `null` or omission stores one triple per mesh vertex.
   */
  indices?: number[] | null;

  /**
   * Flat position deltas `[dx,dy,dz,...]` in metres, in the mesh's own frame:
   * one triple per entry of `indices`, or per mesh vertex when `indices` is
   * `null`.
   */
  positions: number[];

  /**
   * Flat normal deltas `[dx,dy,dz,...]`, laid out as `positions`; `null`
   * leaves normals unchanged by this target.
   */
  normals: number[] | null;

  /**
   * Pose-driven weight; `null` or omission leaves the weight to expressions. A
   * driven target cannot share its name with an expression preset or ARKit
   * channel, ignoring case, because the viewer writes those names from the
   * expression after the pose.
   */
  driver?: IAutoMovieMorphTargetDriver | null;
}
