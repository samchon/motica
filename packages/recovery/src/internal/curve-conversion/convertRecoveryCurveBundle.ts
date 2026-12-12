import type {
  AutoMovieRecoveryCurveData,
  AutoMovieRecoveryCurveFormat,
  IAutoMovieRecoveryCurveBundle,
} from "@automovie/interface";

import { convertRecoveryCurve } from "./convertRecoveryCurve";
import { rebindRecoveryCurveAuthorities } from "./rebindRecoveryCurveAuthorities";

/**
 * Copies a saved Recovery record and converts each declared cubic to the
 * requested basis.
 */
export function convertRecoveryCurveBundle<
  T extends IAutoMovieRecoveryCurveBundle,
  Format extends AutoMovieRecoveryCurveFormat,
>(input: T, format: Format): AutoMovieRecoveryCurveData<T, Format>;

export function convertRecoveryCurveBundle(
  input: IAutoMovieRecoveryCurveBundle,
  format: AutoMovieRecoveryCurveFormat,
): IAutoMovieRecoveryCurveBundle {
  const owned: IAutoMovieRecoveryCurveBundle = structuredClone(input);
  function curve(
    value: IAutoMovieRecoveryCurveBundle.ICurve,
  ): IAutoMovieRecoveryCurveBundle.ICurve {
    return convertRecoveryCurve(value, format);
  }
  function sections(
    list: readonly IAutoMovieRecoveryCurveBundle.ISection[],
  ): IAutoMovieRecoveryCurveBundle.ISection[] {
    return list.map(
      (
        section: IAutoMovieRecoveryCurveBundle.ISection,
      ): IAutoMovieRecoveryCurveBundle.ISection => ({
        ...section,
        loops: section.loops.map(
          (loop: { curve: IAutoMovieRecoveryCurveBundle.ICurve }) => ({
            ...loop,
            curve: curve(loop.curve),
          }),
        ),
      }),
    );
  }
  const result: IAutoMovieRecoveryCurveBundle = {
    ...owned,
    ...(owned.curve === undefined ? {} : { curve: curve(owned.curve) }),
    ...(owned.loft === undefined
      ? {}
      : { loft: { ...owned.loft, sections: sections(owned.loft.sections) } }),
    ...(owned.sections === undefined
      ? {}
      : { sections: sections(owned.sections) }),
    ...(owned.reports === undefined
      ? {}
      : {
          reports: owned.reports.map(
            (report: IAutoMovieRecoveryCurveBundle.IReport): IAutoMovieRecoveryCurveBundle.IReport => ({
              ...report,
              open: report.open.map(
                (arc: { curve: IAutoMovieRecoveryCurveBundle.ICurve }) => ({
                  ...arc,
                  curve: curve(arc.curve),
                }),
              ),
              ...(report.partial === undefined ? {} : {
                partial: report.partial.map(
                  (arc: IAutoMovieRecoveryCurveBundle.IReportOpenItem): IAutoMovieRecoveryCurveBundle.IReportOpenItem => ({
                    ...arc,
                    curve: curve(arc.curve),
                  }),
                ),
              }),
            }),
          ),
        }),
    ...(owned.curveOverrides === undefined
      ? {}
      : {
          curveOverrides: owned.curveOverrides.map(
            (override: { curve: IAutoMovieRecoveryCurveBundle.ICurve }) => ({
              ...override,
              curve: curve(override.curve),
            }),
          ),
        }),
  };
  rebindRecoveryCurveAuthorities(input, result);

  // The result is the input's record with each declared curve place in the
  // requested basis, which is what the mapped type of the overload states.
  return result;
}
