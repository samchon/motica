import type {
  AutoMovieHumanSex,
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadInputs,
  IAutoMovieHumanHeadLane,
  IAutoMovieHumanHeadPlacement,
  IAutoMovieHumanNeckSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_HEAD_LANE_SEARCH } from "../internal/head/head-lane/HUMAN_HEAD_LANE_SEARCH";
import { humanHeadLaneCreate } from "../internal/head/head-lane/humanHeadLaneCreate";
import { humanHeadLanePrepare } from "../internal/head/head-lane/humanHeadLanePrepare";

/**
 * The head lane as the figure consumes it: the head's construction subtree
 * (`AutoMovieHumanHeadTree`) from the person's inputs and its shared regular
 * neck boundary. The head mass and trunk consume that original boundary before
 * lofting; the body continues their open ends without a search or a hidden
 * overlap. Retained fold metadata serves existing lane readers.
 *
 * The layout reads the neck's generating curves, with the tragion at its
 * published drop, each auricle's top at its own published height and the face
 * plan's exponent from the supplied inputs. Globe frames use the same
 * profile/recess seat as the tree's orbit cutters; they are records until the
 * eye module supplies its globe and lid parts.
 *
 * @evidence contracts/common.md#principled-implementation Places the tree, joints, globe frames and attachment sites from one anatomical layout and its generating neck and head axes.
 * @evidence contracts/common.md#clear-and-simple-design Owns the head subtree and the records the body and appearance actually consume; no second head assembly is built.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Preserves both sides' own eye and ear inputs and uses the same construction without a person branch.
 * @evidence contracts/common.md#meaningful-documentation States the tree boundary, units and the distinction between globe records and the pending eye parts.
 * @evidence contracts/performance.md#efficient-algorithms Constructs each bare head view once and the tree once, without old radial skin, ear-event or jaw assembly.
 * @evidence contracts/performance.md#reuse-equivalent-work The lane's layout supplies its parts, skeleton references, globe records and attachment publication.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns the returned tree, source definitions/raw lofts and small records until releasing that definition; profile observation samples remain call-local and no Human global cache retains them.
 */
export namespace AutoMovieHumanHeadLane {
  /**
   * The head lane of a person.
   *
   * @param inputs The head construction's inputs
   *   (`AutoMovieHumanBodyLaw.headInputs`).
   * @param sex The person's sex.
   * @param neck The pure generating source shared with the transitional trunk
   *   adapter; its bottom mean locates the head mass's internal overlap.
   * @returns The subtree and its fold.
   * @evidence contracts/common.md#principled-implementation Consumes the analytic neck layout, applies the same published tragion, ear-top and face-fullness laws as the debug consumers, and seats globes on the orbit cutters' profile/recess definition.
   * @evidence contracts/common.md#clear-and-simple-design Returns the head tree together with the small records needed by actual body, skeleton and appearance consumers.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Each eye and ear reads its own dimensions. The measured old-to-new eye displacement is a deliberate definition change, not an output-preserving optimization.
   * @evidence contracts/common.md#meaningful-documentation Names the consumed input context and records, their calibration units and the pending eye-part boundary.
   * @evidence contracts/performance.md#efficient-algorithms Builds one layout and one set of bare view lofts; the body's engine realization remains the single composed skin.
   * @evidence contracts/performance.md#reuse-equivalent-work One plan and one seat supply both globe records and attachment readers without rebuilding an old head.
   * @evidence contracts/performance.md#bound-retention-and-release-resources The returned source intentionally retains actual millimetre parts, invocation map and raw lofts; these and the tree, lip curve and canonical records share the caller's definition lifetime.
   */
  export function create(
    inputs: IAutoMovieHumanHeadInputs,
    sex: AutoMovieHumanSex,
    neck: IAutoMovieHumanNeckSource.IOutput,
    prepared?: IAutoMovieHumanHeadLane.IPrepared,
  ): IAutoMovieResult<IAutoMovieHumanHeadLane.IOutput, IAutoMovieGeometryError, null> {
    return humanHeadLaneCreate(inputs, sex, neck, prepared);
  }

  /**
   * Prepare the exact material source and body/appearance records first.
   *
   * @evidence contracts/common.md#principled-implementation The public layout and selected tragion, ear-top and face-fullness laws prepare the canonical mass; the same closed plan supplies all records.
   * @evidence contracts/common.md#clear-and-simple-design Independent body observations need no regional face source or complete head tree.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No regional failure is hidden or replaced, and source preparation claims no completed merge or head skin.
   * @evidence contracts/common.md#meaningful-documentation Inputs are the immutable invocation reused by create; calibration-mm sources remain distinct from metre operators.
   * @evidence contracts/performance.md#efficient-algorithms One layout and mass preparation plus constant-size records; no regional part or final body realization occurs.
   * @evidence contracts/performance.md#reuse-equivalent-work A later create borrows these exact sources and records without rebuilding mass or neck.
   * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns the source, records and fixed-size placement context; no global cache is added.
   */
  export function prepare(
    inputs: IAutoMovieHumanHeadInputs,
    sex: AutoMovieHumanSex,
    neck: IAutoMovieHumanNeckSource.IOutput,
    shared?: IAutoMovieHumanHeadPlacement.IOutput,
  ): IAutoMovieResult<IAutoMovieHumanHeadLane.IPrepared, IAutoMovieGeometryError, null> {
    return humanHeadLanePrepare(inputs, sex, neck, shared);
  }

  /**
   * Existing share of the head-mass station range used by the body's neck-fold
   * search.
   *
   * @evidence contracts/common.md#principled-implementation Bounds the existing intersection search on the actual head source.
   * @evidence contracts/common.md#clear-and-simple-design One explicit search policy supplies the lane record.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts This does not move a source, create contact or certify internal overlap.
   * @evidence contracts/common.md#meaningful-documentation Names its search-only, dimensionless role.
   * @evidenceExclude contracts/performance.md#efficient-algorithms A scalar executes no work.
   * @evidenceExclude contracts/performance.md#reuse-equivalent-work No preparation occurs.
   * @evidenceExclude contracts/performance.md#bound-retention-and-release-resources A scalar owns no resource.
   */
  export const SEARCH = HUMAN_HEAD_LANE_SEARCH;
}
