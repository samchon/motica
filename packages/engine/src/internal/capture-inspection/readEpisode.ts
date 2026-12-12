import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import { readTime } from "../capture-clock/readTime";
import type { ICaptureRecordFields as IFields } from "../capture-journal/ICaptureRecordFields";
import { isCount } from "../capture-journal/isCount";
import { readCaptureRecordFields as fieldsOf } from "../capture-journal/readCaptureRecordFields";
import { readObservation } from "./readObservation";

/**
 * Read a finding episode's identity, sample count and observed witnesses.
 */
export function readEpisode(
  value: unknown,
): IAutoMovieInspectionDiagnostics.IEpisode | null {
  const fields: IFields | null = fieldsOf(value);
  if (
    fields === null ||
    typeof fields.scope !== "string" ||
    !isCount(fields.samples) ||
    fields.samples === 0 ||
    (fields.sampledShotClock !== undefined &&
      typeof fields.sampledShotClock !== "boolean")
  )
    return null;
  const first: IAutoMovieInspectionDiagnostics.IObservation | null =
    readObservation(fields.first);
  const worst: IAutoMovieInspectionDiagnostics.IObservation | null =
    readObservation(fields.worst);
  const last: IAutoMovieInspectionDiagnostics.ITime | null =
    readTime(fields.last);
  const firstSample: IAutoMovieInspectionDiagnostics.ITime | null | undefined =
    fields.firstSample === undefined ? undefined : readTime(fields.firstSample);
  if (
    first === null || worst === null || last === null || firstSample === null ||
    (firstSample !== undefined && firstSample.filmTime > last.filmTime)
  )
    return null;
  const episode: IAutoMovieInspectionDiagnostics.IEpisode =
    value as IAutoMovieInspectionDiagnostics.IEpisode;
  return first === fields.first && worst === fields.worst &&
    last === fields.last && firstSample === fields.firstSample
    ? episode
    : {
        ...episode,
        first,
        worst,
        last,
        ...(firstSample === undefined ? {} : { firstSample }),
      };
}
