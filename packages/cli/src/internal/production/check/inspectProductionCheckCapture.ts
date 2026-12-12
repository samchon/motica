import { AutoMovieEngineCaptureRecord } from "@automovie/engine";
import type {
  IAutoMovieCaptureRecord,
  IAutoMovieCaptureRecordDrawnCell,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieProductionCheck,
  IAutoMovieProductionCheckCapture,
} from "@automovie/interface";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { hashFile } from "../../file/hashFile";
import { formatCount } from "../../text/formatCount";

/**
 * Read one source-owned diagnostic from a capture's selected camera and pass. A
 * still covers one second. A frame interval needs a drawn cell and checked
 * diagnostic coverage for each consecutive frame in its half-open range. The
 * aggregate capture audit carries no cell address, so a record mixing views or
 * passes at one of the chosen times cannot establish this particular
 * observation.
 *
 * @param check The authored capture criterion.
 * @param record The capture writer's persisted JSON.
 * @param root The production directory resolving the record and its stills.
 * @param hashMedia Digests a still's bytes with SHA-256.
 * @returns The supported verdict with the exact record to reopen.
 */
export async function inspectProductionCheckCapture(
  check: IAutoMovieProductionCheckCapture,
  record: unknown,
  root: string,
  hashMedia: (file: string) => Promise<string> = hashFile,
): Promise<
  Pick<IAutoMovieProductionCheck.IResult, "state" | "message" | "evidence">
> {
  const evidence: string = check.record;
  function absent(message: string) {
    return {
      state: "unobserved" as const,
      message,
      evidence,
    };
  }
  const observation = AutoMovieEngineCaptureRecord.observe(record);
  if (!observation.success)
    return absent(
      observation.errors.map(({ cause, reason }): string => {
        switch (cause) {
          case "missing":
            return "Run the scoped capture to write its record.";
          case "unfinished":
            return "The capture has not finished.";
          case "malformed":
            return "Capture the selected subject with its diagnostic enabled.";
          default:
            return reason;
        }
      }).join("\n"),
    );
  const capture = observation.value;
  if (capture === null || capture.subject !== check.subject)
    return absent("Capture the selected subject with its diagnostic enabled.");

  const at: IAutoMovieProductionCheck.ICaptureTime = check.at;
  function atTime(time: IAutoMovieInspectionDiagnostics.ITime): boolean {
    return at.type === "second"
      ? time.filmTime === at.second
      : time.outputFrame !== undefined &&
          at.fromFrame <= time.outputFrame &&
          time.outputFrame < at.endFrame;
  }
  const rows: IAutoMovieCaptureRecord.IObservationCell[] = capture.rows.filter(
    (row: IAutoMovieCaptureRecord.IObservationCell): boolean =>
      atTime({
        filmTime: row.time.seconds,
        ...(row.time.frame === null ? {} : { outputFrame: row.time.frame }),
      }),
  );
  if (
    rows.some(
      (row: IAutoMovieCaptureRecord.IObservationCell): boolean =>
        row.view !== check.view || row.pass !== check.pass,
    )
  )
    return absent(
      `Capture the selected interval through only ${check.view} / ${check.pass}; this audit combines other views or passes.`,
    );
  if (rows.length === 0)
    return absent("The requested samples were not captured.");
  if (
    rows.some(
      (row: IAutoMovieCaptureRecord.IObservationCell): boolean => !row.success,
    )
  )
    return {
      state: "failed",
      message: "A selected capture cell failed to draw.",
      evidence,
    };

  const coverage: readonly IAutoMovieInspectionDiagnostics.ICoverageRange[] =
    capture.coverage.filter(
      (range: IAutoMovieInspectionDiagnostics.ICoverageRange): boolean =>
        range.scope === check.occurrence &&
        range.coverage.check === check.diagnostic.check &&
        range.coverage.key === check.diagnostic.key,
    );
  const expected: number =
    at.type === "second" ? 1 : at.endFrame - at.fromFrame;
  const observed: Set<number> = new Set();
  const directory: string = path.resolve(root, path.dirname(check.record));
  let from: number = Infinity;
  let to: number = -Infinity;
  for (const row of rows) {
    if (!row.success) continue;
    const { frame, seconds }: IAutoMovieCaptureRecordDrawnCell["time"] =
      row.time;
    const matching: readonly IAutoMovieInspectionDiagnostics.ICoverageRange[] =
      coverage.filter(
        (range: IAutoMovieInspectionDiagnostics.ICoverageRange): boolean =>
          frame !== null &&
          range.first.outputFrame !== undefined &&
          range.last.outputFrame !== undefined
            ? range.first.outputFrame <= frame &&
              frame <= range.last.outputFrame &&
              range.samples ===
                range.last.outputFrame - range.first.outputFrame + 1
            : range.first.filmTime === seconds &&
              range.last.filmTime === seconds,
      );
    if (
      matching.length !== 0 &&
      matching.every(
        (range: IAutoMovieInspectionDiagnostics.ICoverageRange): boolean =>
          range.coverage.success,
      ) &&
      (await retainsStill(row, directory, hashMedia))
    ) {
      observed.add(frame ?? seconds);
      from = Math.min(from, seconds);
      to = Math.max(to, seconds);
    }
  }
  if (observed.size !== expected)
    return absent(
      `Only ${observed.size}/${expected} requested samples have checked coverage and matching stills. Recapture the requested samples.`,
    );

  const episodes: readonly IAutoMovieInspectionDiagnostics.IEpisode[] =
    capture.episodes.filter(
      (episode: IAutoMovieInspectionDiagnostics.IEpisode): boolean =>
        episode.scope === check.occurrence &&
        episode.worst.finding.check === check.diagnostic.check &&
        episode.worst.finding.key === check.diagnostic.key &&
        overlaps(episode, from, to),
    );
  const failure: IAutoMovieInspectionDiagnostics.IEpisode | undefined =
    episodes.find(
      (episode: IAutoMovieInspectionDiagnostics.IEpisode): boolean =>
        episode.worst.finding.category === "error" &&
        episode.worst.finding.confidence === "confirmed" &&
        atTime(episode.worst.time),
    );
  if (failure !== undefined)
    return {
      state: "failed",
      message: failure.worst.finding.message,
      evidence,
    };
  if (episodes.length !== 0)
    return absent(
      "Retake the finding's interval to separate possible or neighboring defects.",
    );

  if (
    capture.unmatched.some(
      (entry): boolean =>
        entry.scope === check.occurrence &&
        entry.check === check.diagnostic.check &&
        entry.key === check.diagnostic.key &&
        touchesUncovered(entry.uncovered, from, to),
    )
  )
    return absent(
      "The comparison lacks coverage of an error affecting this selection. Capture both affected intervals.",
    );
  return {
    state: "passed",
    message: `${formatCount(observed.size, "requested sample")} checked.`,
    evidence,
  };
}

/**
 * Relate a finding's observed extent to a requested time. Unknown frame
 * identity stays unresolved.
 */
function overlaps(
  episode: IAutoMovieInspectionDiagnostics.IEpisode,
  from: number,
  to: number,
): boolean {
  const first: number = episode.first.time.filmTime;
  const last: number = episode.last.filmTime;
  const worst: number = episode.worst.time.filmTime;
  return (
    Math.min(first, last, worst) <= to && from <= Math.max(first, last, worst)
  );
}

function touchesUncovered(
  ranges: readonly IAutoMovieInspectionDiagnostics.IInterval[] | undefined,
  from: number,
  to: number,
): boolean {
  return (
    ranges === undefined ||
    ranges.length === 0 ||
    ranges.some(
      (range: IAutoMovieInspectionDiagnostics.IInterval): boolean =>
        range.start <= to && from <= range.end,
    )
  );
}

/**
 * Whether the still a row names exists with the bytes its file digest records.
 * Keep permission and other read failures visible.
 */
async function retainsStill(
  row: IAutoMovieCaptureRecordDrawnCell,
  directory: string,
  hashMedia: (file: string) => Promise<string>,
): Promise<boolean> {
  if (!row.file.endsWith(".png") || row.file !== path.basename(row.file))
    return false;
  const file: string = path.join(directory, row.file);
  try {
    if (!(await fs.stat(file)).isFile()) return false;
    // A recorded digest only matches the actual hash, so its spelling needs no
    // separate test.
    return (await hashMedia(file)) === row.fileSha256;
  } catch (error) {
    const code: string | undefined = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR" || code === "EISDIR")
      return false;
    throw error;
  }
}
