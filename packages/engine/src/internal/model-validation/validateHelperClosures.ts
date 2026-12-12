import type {
  IAutoMovieHelperBone,
  IAutoMovieHelperClosure,
  IAutoMovieSkeleton,
  IAutoMovieViolationAppendRotationSink,
} from "@automovie/interface";

/**
 * Admit the closures of a skeleton's helpers.
 *
 * Each closure needs an opposite among the skeleton's other helpers that
 * declares no closure of its own, so each pair closes once, and a contact of
 * finite positive degrees.
 *
 * @param skeleton The skeleton declaring the helpers.
 * @param path Diagnostic path of `skeleton`.
 * @param collector Receives the violations.
 */
export function validateHelperClosures(
  skeleton: IAutoMovieSkeleton,
  path: string,
  collector: IAutoMovieViolationAppendRotationSink,
): void {
  const helpers: readonly IAutoMovieHelperBone[] = skeleton.helpers ?? [];
  helpers.forEach((helper: IAutoMovieHelperBone, i: number): void => {
    const closure: IAutoMovieHelperClosure | null | undefined = helper.closure;
    if (closure === undefined || closure === null) return;
    const cp: string = `${path}.helpers[${i}].closure`;
    const opposite: IAutoMovieHelperBone | undefined = helpers.find(
      (other: IAutoMovieHelperBone): boolean =>
        other.bone === closure.opposite && other !== helper,
    );
    if (opposite === undefined)
      collector.push(
        "type",
        `${cp}.opposite`,
        `closure opposite "${closure.opposite}" is not another helper of the skeleton`,
        closure.opposite,
      );
    else if (opposite.closure !== undefined && opposite.closure !== null)
      collector.push(
        "type",
        `${cp}.opposite`,
        `closure opposite "${closure.opposite}" declares a closure of its own; declare each pair once`,
        closure.opposite,
      );
    if (!(Number.isFinite(closure.contact) && closure.contact > 0))
      collector.push(
        "range",
        `${cp}.contact`,
        "closure contact must be finite positive degrees",
        closure.contact,
      );
  });
}
