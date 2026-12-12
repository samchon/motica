import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";

/**
 * Per-vertex binding to the owning model's own rigid parts: which parts
 * influence each vertex and by how much. A model with no humanoid skeleton,
 * such as a quadruped drawn over its links' bars, deforms one continuous mesh
 * this way as those parts move.
 *
 * A vertex follows `Σ w·(P_j(t)·B_j⁻¹)` applied to its rest position, where
 * `P_j` is joint part `j`'s current model-space placement and `B_j` its stored
 * bind, as glTF stores a skin's inverse bind matrices and a skeleton its
 * bones' `rest`. The bind is stored because posing rewrites a part's
 * `transform` (`AutoMovieEngineEntity.prepareDraw`, an archetype's `reposed`),
 * so a posed model no longer holds its rest. A joint part's static scale
 * cancels in `P_j(t)·B_j⁻¹`, so every blended transform is rigid. The
 * part-skinned part itself stays where the model has it: it rides no link
 * body (`IAutoMovieLinkBody.parts`), which would move it a second time.
 *
 * Both influence arrays are grouped in fours per vertex (glTF's
 * four-influences convention): vertex `i` is influenced by
 * `boneIndices[4i .. 4i+3]` with normalized `weights[4i .. 4i+3]`, as in
 * {@link IAutoMovieMeshSkin}.
 */
export interface IAutoMovieMeshPartSkin {
  /**
   * Ids of the owning model's parts a vertex may be bound to, unique. Each is a
   * rigid part other than the one this mesh belongs to.
   */
  joints: string[];

  /**
   * Each joint part's model-space placement at rest, aligned with `joints`:
   * its `transform` for a part on the model root, its bone's rest placement
   * times its `transform` for a part on a bone. The producer writes it at rest,
   * and posing carries it unchanged.
   */
  binds: IAutoMovieTransform[];

  /** Per-vertex part indices into `joints`, grouped in fours. */
  boneIndices: number[];

  /**
   * Finite per-vertex weights in `[0,1]`, grouped in fours, each vertex's four
   * summing to one within `1e-6`.
   */
  weights: number[];

  /**
   * How a vertex blends its joints' transforms; omission means `"linear"`.
   * The methods are {@link IAutoMovieMeshSkin.method}'s.
   */
  method?: "linear" | "dual-quaternion";
}
