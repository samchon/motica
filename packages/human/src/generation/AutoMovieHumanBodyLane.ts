import type { IAutoMovieGeometryError, IAutoMovieHumanBodyLane, IAutoMovieResult } from "@automovie/interface";

import { humanBodyLaneCreate } from "../internal/body-anatomy/body-lane/humanBodyLaneCreate";
import { humanBodyLaneDefine } from "../internal/body-anatomy/body-lane/humanBodyLaneDefine";
import { humanBodyLaneRealize } from "../internal/body-anatomy/body-lane/humanBodyLaneRealize";

/**
 * The body lane's subtree (#3047 to #3051) as one construction tree realized by
 * the engine (`AutoMovieHumanBodyTree`): every part a view node built from its
 * views, every join a merge node with a search seed and fold widths, published
 * as chains and the realized body for the calibration, from the laws the caller
 * binds.
 *
 * Parts: the trunk with its breasts and gluteal masses
 * (`AutoMovieHumanTrunkBuild`), each leg as one walk over femur and tibia
 * (`AutoMovieHumanLegWalk`), each arm with its palm as one walk
 * (`AutoMovieHumanArmWalk`), each foot (`AutoMovieHumanFootPart`), each finger
 * and thumb as a joint-normal walk (`AutoMovieHumanDigitWalk`), and each toe in
 * its fixed foot-axis observation planes (`AutoMovieHumanToePart`).
 *
 * Joins, the part being the solid whose station lines leave the host across the
 * fold, the host the whole subtree built before it: masses after their trunk
 * and same-leg parents; each toe onto its foot, the leg onto that foot (seeded
 * at the ankle's front), and the leg with its foot onto the trunk (seeded at
 * the inguinal fold, R the caller's operational join softness, capped at half
 * the gap between the two hip centres so the two legs' rails never cross at the
 * perineum); each digit onto its arm's palm, and the arm with its hand onto the
 * trunk (seeded at the axilla vault). A digit's or a toe's web is capped at
 * half the gap to its nearest neighbour's base, so neighbouring webs' rails
 * never cross.
 *
 * Failed original definitions keep their diagnostics. Admitted originals remain
 * attempt leaves: the engine performs their lofts and names failed leaves/joins
 * and its rollback. A source tree is not a completed skin.
 */
export namespace AutoMovieHumanBodyLane {
  /**
   * Assemble and fully realize the body lane through its shared definition.
   *
   * @param input The trunk, both sides' parts and their folds.
   * @returns The chains, the realized body and the diagnostics.
   */
  export function create(
    input: IAutoMovieHumanBodyLane.IInput,
  ): IAutoMovieResult<IAutoMovieHumanBodyLane.IOutput, IAutoMovieGeometryError, null> {
    return humanBodyLaneCreate(input);
  }

  /**
   * Realize the exact production root without redefining its originals.
   *
   * @evidence contracts/common.md#principled-implementation Sends the supplied definition's identical root and limits to the existing body-tree realizer.
   * @evidence contracts/common.md#clear-and-simple-design Keeps full solid realization separate from source construction.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts A missing trunk retains its real failure and empty publication; no fixture or substitute surface is made.
   * @evidence contracts/common.md#meaningful-documentation Distinguishes definition diagnostics from new final-realization diagnostics.
   * @evidence contracts/performance.md#efficient-algorithms Requests one engine realization of the source leaves rather than preceding it with unrequested body raw lofts. Explicit inspection raw is separate and is not an engine preloft cache.
   * @evidence contracts/performance.md#reuse-equivalent-work Consumes the already assembled tree and source diagnostics.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Copies diagnostics before realization so the borrowed definition remains unmodified.
   */
  export function realize(
    definition: IAutoMovieHumanBodyLane.IDefinition,
  ): IAutoMovieHumanBodyLane.IOutput {
    return humanBodyLaneRealize(definition);
  }

  /**
   * Build the production source parts and tree, without realizing joins or
   * final skin.
   *
   * @evidence contracts/common.md#principled-implementation Runs the same anatomical source builders and fold declarations that create fully realizes.
   * @evidence contracts/common.md#clear-and-simple-design Returns one explicit production definition rather than a partial calibration.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Uses no alternative geometry, fixture, intermediate throw or fake successful body.
   * @evidence contracts/common.md#meaningful-documentation A null root and source diagnostics preserve construction failures; final joins have not run.
   * @evidence contracts/performance.md#efficient-algorithms Constructs each required source part once and assembles a linear-size tree.
   * @evidence contracts/performance.md#reuse-equivalent-work Source inspection and full production realization share this exact stage.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Returns call-owned definition records without caching a person or mesh.
   */
  export function define(
    input: IAutoMovieHumanBodyLane.IInput,
  ): IAutoMovieResult<IAutoMovieHumanBodyLane.IDefinition, IAutoMovieGeometryError, null> {
    return humanBodyLaneDefine(input);
  }
}
