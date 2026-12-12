import { AutoMovieEngineLoftViewSource } from "@automovie/engine";
import type {
  IAutoMovieHumanHeadTapeSource,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

/**
 * Admit the actual complete original field once, without lofting.
 *
 * @evidence contracts/common.md#principled-implementation Uses the same public original-source admission as the native geometry reader.
 * @evidence contracts/common.md#clear-and-simple-design One reader retains its exact part and scalar preparations.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Girth-only or failed direct sources are refused instead of replaced.
 * @evidence contracts/common.md#meaningful-documentation Admission does not imply that every proposed oblique path is regular.
 * @evidence contracts/performance.md#efficient-algorithms Original scalar admission is linear in declared knot populations.
 * @evidence contracts/performance.md#reuse-equivalent-work Subsequent path queries reuse the admitted scalar preparations.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns caller-owned source references without global retention.
 */
export function humanHeadTapeSourceOf(
  part: IAutoMovieViewPart,
): IAutoMovieHumanHeadTapeSource.IReader {
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(part);
  if (admitted === null || !admitted.success)
    throw new Error(
      `Head tape has no admitted direct original source: ${part.name}`,
    );
  return { part, source: admitted.value };
}
