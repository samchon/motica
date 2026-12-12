import type {
  IAutoMovieHumanBodyTree,
  IAutoMovieHumanMassSource,
  IAutoMovieHumanNamedSource,
  IAutoMovieHumanSourceRealization,
  IAutoMovieLoftContract,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanMassSourceSeed } from "../mass-source/humanMassSourceSeed";
import { humanMassDiagnostics } from "../mass-part/humanMassDiagnostics";

/**
 * Resolve a declared mass fold only when assembling its actual tree.
 * @evidence contracts/common.md#principled-implementation Reads the same final original and consumed parent, and passes its actual exit charts to the existing point-seed join.
 * @evidence contracts/common.md#clear-and-simple-design Original/tape preparation stays independent of an explicitly requested assembly seed.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts A failed seed is a named fold diagnostic without search fallback, source displacement or fake kept-face success.
 * @evidence contracts/common.md#meaningful-documentation The raw parent supplies a seed candidate; the engine validates the final kept atlas and loop.
 * @evidence contracts/performance.md#efficient-algorithms Performs one bounded source seed solve only for an assembly or explicit seed observer, never a lone original request.
 * @evidence contracts/performance.md#reuse-equivalent-work Borrows the actual final original/connection instead of making another parent or mass.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns a call-owned fold record; diagnostics belong to its caller and no cache is added.
 */
export function humanBodyTreeMassFold(
  fold: IAutoMovieHumanBodyTree.IFold,
  sources: readonly IAutoMovieHumanNamedSource[],
  diagnostics: IAutoMovieLoftContract.IDiagnostic[],
): IAutoMovieHumanBodyTree.IFold | null {
  const source: IAutoMovieHumanSourceRealization | undefined = sources
    .filter(
      (source: IAutoMovieHumanNamedSource): boolean =>
        source.name === fold.partFace,
    )
    .at(-1)?.result;
  let detail: string;
  try {
    if (
      source?.part === undefined ||
      source.part === null ||
      source.massConnection === undefined
    )
      detail =
        "The actual mass original or its consumed parent connection is unavailable";
    else {
      const seed: IAutoMovieResult<IAutoMovieHumanMassSource.ISeed, IAutoMovieGeometryError, null> =
        humanMassSourceSeed(source.part, source.massConnection);
      diagnostics.push(...humanMassDiagnostics(
        `fold.${fold.partFace}`,
        "parent source seed",
        seed,
      ));
      if (!seed.success) return null;
      return {
        ...fold,
        hostFace: seed.value.owner,
        sourceSeed: seed.value,
      };
    }
  } catch (error: unknown) {
    detail = error instanceof Error ? error.message : String(error);
  }
  diagnostics.push({
    producer: `fold.${fold.partFace}`,
    level: 3,
    contract: "parent source seed",
    detail,
  });
  return null;
}
