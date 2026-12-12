import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureSelection,
  IAutoMovieCaptureSubject,
  IAutoMovieInspectionSweepUnit,
  IAutoMovieResult,
} from "@automovie/interface";

import { expandInspectionSweep } from "../collision-inspection/expandInspectionSweep";

/**
 * Each unit the sweep pattern matches, alone and with its neighbours.
 */
export function planCaptureSweep(
  request: Pick<IAutoMovieCapturePlanRequest, "sweep" | "margin">,
  subject: Pick<IAutoMovieCaptureSubject, "drawables">,
): IAutoMovieResult<IAutoMovieCaptureSelection[], IAutoMovieCaptureAdmissionError, null> {
  const units: ReturnType<typeof expandInspectionSweep> = expandInspectionSweep(
    {
      objects: subject.drawables,
      pattern: request.sweep!,
      margin: request.margin,
    },
  );
  if (!units.success)
    return {
      ...units,
      errors: units.errors.map((error) => ({
        ...error,
        path: error.path === "pattern" ? "request.sweep"
          : error.path === "margin" ? "request.margin"
          : error.path.replace(/^objects/u, "subject.drawables"),
      })),
    };

  // A unit with no neighbour draws once, since its neighbour cell would equal its alone cell.
  const value: IAutoMovieCaptureSelection[] = units.value.flatMap(
    (
      unit: IAutoMovieInspectionSweepUnit,
    ): IAutoMovieCaptureSelection[] => {
      const self: string[] = unit.unit === "" ? ["**"] : [...unit.alone];
      return [
        { kind: "alone", unit: unit.unit, parts: self },
        ...(unit.neighbours.length === 0
          ? []
          : [
              {
                kind: "neighbours",
                unit: unit.unit,
                parts: [...self, ...unit.neighbours],
              } satisfies IAutoMovieCaptureSelection,
            ]),
      ];
    },
  );
  return { ...units, value };
}
