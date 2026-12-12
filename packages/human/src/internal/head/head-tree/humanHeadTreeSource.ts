import { AutoMovieEngineConstructionViews } from "@automovie/engine";
import type {
  IAutoMovieConstructionView,
  IAutoMovieHumanHeadTree,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadTreeView } from "./humanHeadTreeView";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Evaluate an explicit metre declaration for fixed-chart caliper bases and
 * independent eye studies. Production parts instead use leaf() and their
 * actual source context, preserving arbitrary source callbacks.
 *
 * @evidence contracts/common.md#principled-implementation Uses the declaration converter and engine evaluator only at the explicit caliper/study boundary; production source leaves do not use this serializer.
 * @evidence contracts/common.md#clear-and-simple-design Returns the declaration and evaluated part explicitly; no registry, global cache or inferred output correction is introduced.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not clamp endpoints, widen an oracle, fit a reference or recover a declaration from an emitted skin. A failed source conversion remains a named error.
 * @evidence contracts/common.md#meaningful-documentation States which explicit caliper/study callers convert units and separates arbitrary production callbacks from that boundary.
 * @evidence contracts/performance.md#efficient-algorithms One linear declaration conversion and engine source-axis preparation; this function creates no loft.
 * @evidence contracts/performance.md#reuse-equivalent-work Caliper bases and study readers retain their evaluated part and explicit declaration; production retains its original part separately.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns two call-owned records with no global retention; the engine owns factory-axis metadata.
 */
export function humanHeadTreeSource(
  part: IAutoMovieViewPart,
): IAutoMovieHumanHeadTree.ISourceResult {
  const declaration: IAutoMovieConstructionView = humanHeadTreeView(part);
  const evaluated = AutoMovieEngineConstructionViews.part(declaration);
  if (!evaluated.success)
    throw new Error(`Head source ${part.name}: ${humanResultReason(evaluated)}`);
  return { part: evaluated.value, view: declaration };
}
