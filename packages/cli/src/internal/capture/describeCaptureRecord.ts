import type {
  IAutoMovieCaptureCellComparison,
  IAutoMovieCaptureCellRecord,
  IAutoMovieCaptureCompleteRecord,
} from "@automovie/interface";
import * as path from "node:path";

import { formatCount } from "../text/formatCount";
import type { IWorldRootSealWritten } from "./IWorldRootSealWritten";
import { describeCaptureFindings } from "./describeCaptureFindings";

/**
 * What a finished capture printed: the cells drawn into its folder, the
 * backend, the resumed count and world-root manifest when present, each sheet,
 * each cell not drawn with its cause, and each unmatched or changed comparison
 * with the finding lines.
 */
export function describeCaptureRecord(props: {
  record: Pick<IAutoMovieCaptureCompleteRecord, "sheets"> & {
    subject: Pick<IAutoMovieCaptureCompleteRecord["subject"], "name">;
    rows: readonly (Pick<IAutoMovieCaptureCellRecord.ICellMetadata, "name"> &
      ({ success: true } | IAutoMovieCaptureCellRecord.IFailed))[];
    comparison: {
      entries: readonly IAutoMovieCaptureCellComparison[];
      findings: Parameters<typeof describeCaptureFindings>[0];
    } | null;
  };
  folder: string;
  backend: string;
  /** Cells reused from an earlier capture, or null when the capture did not resume. */
  resumed: number | null;
  sealed: IWorldRootSealWritten | null;
}): string[] {
  const { record, folder }: typeof props = props;
  const undrawn: string[] = record.rows.flatMap((row): string[] =>
    row.success ? [] : [`not drawn ${row.name}: ${row.cause}`],
  );
  return [
    `capture ${record.subject.name}: ${record.rows.length - undrawn.length} of ${formatCount(record.rows.length, "cell")} drawn into ${folder}`,
    `backend ${props.backend}`,
    ...(props.resumed === null
      ? []
      : [`resumed ${props.resumed} of ${formatCount(record.rows.length, "cell")}`]),
    ...(props.sealed === null
      ? []
      : [`world root manifest ${props.sealed.file} sha256 ${props.sealed.sha256}`]),
    ...record.sheets.map((sheet: string): string => path.join(folder, sheet)),
    ...undrawn,
    ...(record.comparison === null
      ? []
      : record.comparison.entries.flatMap(
          (entry: IAutoMovieCaptureCellComparison): string[] =>
            entry.state === "unmatched"
              ? [`unmatched ${entry.current ?? entry.earlier}: ${entry.cause}`]
              : entry.mode === "difference" && entry.changed !== 0
                ? [`changed ${entry.current}: ${formatCount(entry.changed, "pixel")}`]
                : [],
        )),
    ...(record.comparison === null
      ? []
      : describeCaptureFindings(record.comparison.findings)),
  ];
}
