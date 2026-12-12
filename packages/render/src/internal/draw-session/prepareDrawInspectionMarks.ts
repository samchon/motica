import type { IAutoMovieConstraintError, IAutoMovieInspectionRequest } from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import { matchInspectionPath } from "../inspection-identity/matchInspectionPath";

/**
 * Bind a subject's marks to a picture request before reading the placed
 * second. Colour assignments also need undeclared kinds for admission.
 * Without either demand, the host has no supplied marks to read.
 */
export function prepareDrawInspectionMarks(
  subject: IAutoMovieRenderDrawScene,
  request: IAutoMovieInspectionRequest,
  report?: (findings: readonly IAutoMovieConstraintError[]) => void,
): IAutoMovieRenderDrawScene["marks"] {
  if (request.marks.length === 0 && request.color.length === 0)
    return undefined;
  if (subject.prepareMarks === undefined)
    return subject.marks === undefined
      ? undefined
      : (seconds) => subject.marks?.(seconds) ?? [];
  return subject.prepareMarks(
    (kind: string): boolean => request.marks.some(
      (pattern: string): boolean =>
        pattern !== "" && matchInspectionPath(kind, pattern),
    ),
    report,
  );
}
