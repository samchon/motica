import { readFile } from "node:fs/promises";
import path from "node:path";

import type { IAutoMovieCliCandidateRecord } from "../../candidate/IAutoMovieCliCandidateRecord";
import { hashFile } from "../file/hashFile";
import { parseJsonFile } from "../file/parseJsonFile";
import { isProductionCheckPathWithin } from "../production/imports/isProductionCheckPathWithin";
import type { ICandidateSource } from "./ICandidateSource";

/**
 * Identify the presented file. A render report binds the file it published
 * beside itself by SHA-256. A plain file uses the commissioned output as its
 * subject. Both variants record paths relative to the production.
 */
export async function readCandidateFile(
  root: string,
  output: string,
  source: ICandidateSource,
): Promise<
  Pick<
    IAutoMovieCliCandidateRecord.ICandidate,
    "subject" | "file" | "sha256" | "revision"
  >
> {
  if (source.type === "file") {
    const file: string = inside(root, source.file);
    return {
      subject: output,
      file: posix(root, file),
      sha256: await hashFile(file),
      revision: null,
    };
  }
  const reportPath: string = inside(root, source.report);
  const report: IRenderReport = parseJsonFile(
    await readFile(reportPath, "utf8"),
    source.report,
  ) as IRenderReport;
  if (report.status !== "published" || report.video === null)
    throw new Error(
      `${source.report} describes a ${report.status} render, not a presented file.`,
    );
  if (report.video !== path.basename(report.video))
    throw new Error(`${source.report} must name a video beside the report.`);
  const file: string = inside(
    root,
    path.join(path.dirname(reportPath), report.video),
  );
  const sha256: string = await hashFile(file);
  if (sha256 !== report.source?.sha256)
    throw new Error(
      `${posix(root, file)} differs from the SHA-256 in ${source.report}.`,
    );
  return {
    subject: report.subject,
    file: posix(root, file),
    sha256,
    revision: report.revision,
  };
}

/** The published report fields used to record a presented artifact. */
interface IRenderReport {
  readonly subject: string;
  readonly revision: string;
  readonly status: "published" | "blocked" | "failed";
  readonly video: string | null;
  readonly source: IRenderReportSource | null;
}

/** The video's digest at publication. */
interface IRenderReportSource {
  readonly sha256: string;
}

function inside(root: string, reference: string): string {
  const file: string = path.resolve(root, reference);
  if (
    path.relative(root, file) === "" ||
    !isProductionCheckPathWithin(root, file)
  )
    throw new Error(`${reference} is outside the production.`);
  return file;
}

function posix(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join("/");
}
