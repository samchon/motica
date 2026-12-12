import {
  AutoMovieEngineCompositionContact,
  AutoMovieEnginePhysicalSkeleton,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieContactReceipt,
  IAutoMovieMark,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";

/**
 * Bind the film's mark readers to the kinds a consumer needs. The custom
 * reader can discover any kind. The engine's physical readers draw selected
 * families in their usual order after the film's seek to the same second.
 *
 * Mount-lifetime histories are prepared the first time their family is bound.
 * Callback histories belong to the placement and can reuse mutable storage,
 * so the corresponding reader prepares them when it samples that placement.
 */
export function prepareMarkFilmProduction(
  production: Pick<IAutoMovieRenderFilmProduction, "marks" | "performance">,
): NonNullable<IAutoMovieRenderDrawScene["prepareMarks"]> {
  function custom(t: number): readonly IAutoMovieMark[] {
    return production.marks?.(t) ?? [];
  }
  const performance: IAutoMovieRenderFilmProduction["performance"] =
    production.performance;
  if (performance === undefined) return () => (t) => [...custom(t)];
  const { bodies, metresPerNewton, maximumArrowLength } = performance;
  type Reader = NonNullable<IAutoMovieRenderDrawScene["marks"]>;
  type MarkResult = IAutoMovieResult<IAutoMovieMark[], IAutoMovieConstraintError, IAutoMovieMark[] | null>;
  type Sample = (seconds: number) => MarkResult;
  type Prepared = IAutoMovieResult<Sample, IAutoMovieConstraintError, null>;
  let skeleton:
    | ReturnType<typeof AutoMovieEnginePhysicalSkeleton.prepareMark>
    | undefined;
  let stableContacts: Prepared | undefined;
  let stableSupports: Prepared | undefined;

  const prepareContacts = (): Prepared => {
    const receipts: readonly IAutoMovieContactReceipt[] =
      typeof performance.contacts === "function"
        ? performance.contacts()
        : performance.contacts;
    const ownership: readonly IAutoMoviePhysicalOwnershipEvent[] | undefined =
      typeof performance.ownership === "function"
        ? performance.ownership()
        : performance.ownership;
    return AutoMovieEngineCompositionContact.prepareMarkContactsOutcome({
      receipts,
      metresPerNewton,
      ...(maximumArrowLength === undefined
        ? {}
        : { maximumLength: maximumArrowLength }),
      ...(ownership === undefined ? {} : { ownership }),
    });
  };
  function prepareSupports(
    supports: IAutoMovieRenderFilmProduction.ISupportHistory,
  ): Prepared {
    return AutoMovieEngineCompositionContact.prepareMarkSupportWrenchesOutcome({
      wrenches: supports.wrenches,
      interval: supports.interval,
      metresPerNewton,
    });
  }
  function read(prepared: Prepared, seconds: number): MarkResult {
    if (!prepared.success) return prepared;
    const result: MarkResult = prepared.value(seconds);
    const warnings: IAutoMovieConstraintError[] = [
      ...(prepared.warnings ?? []), ...(result.warnings ?? []),
    ];
    return { ...result, ...(warnings.length === 0 ? {} : { warnings }) };
  }
  return (asks, report): Reader => {
    const markSkeleton: typeof skeleton =
      asks("joint") || asks("bone")
        ? (skeleton ??= AutoMovieEnginePhysicalSkeleton.prepareMark(bodies))
        : undefined;
    const markContacts: Sample | undefined =
      asks("contact") ||
      (maximumArrowLength !== undefined && asks("contact/clamped"))
        ? typeof performance.contacts === "function" ||
          typeof performance.ownership === "function"
          ? (t: number): MarkResult => read(prepareContacts(), t)
          : (t: number): MarkResult => read((stableContacts ??= prepareContacts()), t)
        : undefined;
    const supportHistory: typeof performance.supports = performance.supports;
    const supportsRequested: boolean =
      asks("support/allocated") || asks("support/shortfall");
    const markSupports: Prepared | undefined =
      supportsRequested &&
      supportHistory !== undefined &&
      typeof supportHistory !== "function"
        ? (stableSupports ??= prepareSupports(supportHistory))
        : undefined;
    return (t: number): IAutoMovieMark[] => {
      const liveSupports:
        | IAutoMovieRenderFilmProduction.ISupportHistory
        | undefined =
        supportsRequested && typeof performance.supports === "function"
          ? performance.supports()
          : undefined;
      const own: readonly IAutoMovieMark[] = custom(t);
      const joints: readonly IAutoMovieMark[] =
        markSkeleton === undefined ? [] : markSkeleton(performance.frame());
      const contacts: MarkResult | undefined = markContacts?.(t);
      const support: Prepared | undefined =
        liveSupports === undefined ? markSupports : prepareSupports(liveSupports);
      const supports: MarkResult | undefined = support === undefined ? undefined : read(support, t);
      const findings: IAutoMovieConstraintError[] = [contacts, supports].flatMap(
        (result): readonly IAutoMovieConstraintError[] =>
          result === undefined ? [] : [
            ...(result.success ? [] : result.errors),
            ...(result.warnings ?? []),
          ],
      );
      if (findings.length > 0) report?.(findings);
      return [
        ...own,
        ...joints,
        ...(contacts?.value ?? []),
        ...(supports?.value ?? []),
      ];
    };
  };
}
