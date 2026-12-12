import type {
  IAutoMovieCaptureObservationError,
  IAutoMovieCaptureRecord,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieResult,
} from "@automovie/interface";

import type { ICaptureRecordFields as IFields } from "../capture-journal/ICaptureRecordFields";
import type { IStoredCaptureRecord as IRecord } from "../capture-journal/IStoredCaptureRecord";
import { readCaptureRecordFields as fieldsOf } from "../capture-journal/readCaptureRecordFields";
import { readCaptureValues } from "../capture-journal/readCaptureValues";
import { readStoredCaptureRecord as readRecord } from "../capture-journal/readStoredCaptureRecord";
import { readCell } from "../capture-stills/readCell";
import { readObservations } from "./readObservations";
import { readUnmatchedErrors } from "./readUnmatchedErrors";

/**
 * Read diagnostic evidence from a complete round. Older observations can omit
 * sheet layout and audit counters; they still need usable cell clocks,
 * coverage, findings, and still identities. Coverage can retain the paths and
 * static or swept basis the checker supplied. Drawn rows can carry
 * source-backed motion trail segments with aligned clocks and positions.
 * Malformed retained trails make the record unreadable. Hash and scope
 * verification are the consumer's responsibility.
 */
export function readCaptureObservation(
  value: unknown,
): IAutoMovieResult<IAutoMovieCaptureRecord.IObserved, IAutoMovieCaptureObservationError, null> {
  const raw: IFields | null = fieldsOf(value);
  if (raw === null || (raw.type === undefined && raw.state === undefined))
    return refuse("missing", "$input", null, "No capture record was supplied.",
      "Supply the stored capture record for the selected round.");
  const record: IRecord | null = readRecord(raw);
  if (record?.type !== "complete")
    return refuse("unfinished", "$input.type", raw.type ?? raw.state,
      "The capture record does not describe a completed round.",
      "Complete the capture before reading its observations.");
  const { subject, rows, comparison }: IFields = record.fields;
  const name: unknown = fieldsOf(subject)?.name;
  if (typeof name !== "string")
    return malformed("$input.subject.name", name, "The capture does not identify its subject.");
  if (!Array.isArray(rows))
    return malformed("$input.rows", typeof rows, "The capture has no readable cell array.");

  const diagnostics: IAutoMovieInspectionDiagnostics.IObservations | null =
    readObservations(record.fields.diagnostics);
  if (diagnostics === null)
    return malformed("$input.diagnostics", typeof record.fields.diagnostics,
      "The capture does not supply complete diagnostic coverage and episodes.");
  const admitted: readonly IAutoMovieCaptureRecord.IObservationCell[] | null =
    readCaptureValues(rows, readCell);
  if (admitted === null)
    return malformed("$input.rows", rows.length, "A capture cell has an unreadable address or observation.");
  const unmatched: readonly IAutoMovieCaptureRecord.IUnmatchedError[] | null =
    readUnmatchedErrors(comparison);
  if (unmatched === null)
    return malformed("$input.comparison", typeof comparison, "The comparison has unreadable unmatched findings.");
  return {
    success: true,
    value: {
      subject: name,
      rows: admitted,
      coverage: diagnostics.coverage,
      episodes: diagnostics.episodes,
      unmatched,
    },
  };

  function malformed(
    path: string, observed: unknown, reason: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieCaptureObservationError> {
    return refuse("malformed", path, observed, reason, "Regenerate the capture record with readable observations.");
  }

  function refuse(
    cause: IAutoMovieCaptureObservationError["cause"],
    path: string,
    observed: unknown,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieCaptureObservationError> {
    return {
      success: false,
      value: null,
      errors: [{ domain: "inspection", kind: "capture-record", type: "observation", severity: "error", cause,
        path, value: observed, expected: "A complete capture record with readable observations", reason, fix }],
    };
  }
}
