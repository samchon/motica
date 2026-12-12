import type { IAutoMovieConstructionNode, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { admitConstruction } from "../internal/solid-construction/admitConstruction";

/**
 * A construction tree's structural admission before work: every node of the
 * closed union, every name used once, and every seed, continuation and trim
 * naming a face of the right subtree. Declared views and explicit native source
 * leaves produce chain part faces. Original profile leaves reserve qualified
 * family/piece faces for atlas hosts and trims; chain-specific part joins and
 * continuation remain restricted to chain leaves. Runtime availability is
 * admitted at each leaf.
 */
export namespace AutoMovieEngineConstructionAdmission {
  /**
   * Admit a tree.
   *
   * @param root The tree's root node.
   * @returns The original premise that refused the tree, when one fails.
   */
  export function admit(
    root: IAutoMovieConstructionNode,
  ): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
    return admitConstruction(root);
  }
}
