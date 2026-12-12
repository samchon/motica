import type {
  IAutoMovieDeliveryContentAudit,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickPoint,
} from "@automovie/interface";
import type * as Render from "@automovie/render";
import { randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { AutoMovieCliReviewTypes } from "../../review/AutoMovieCliReviewTypes";
import type { IAutoMovieCliReviewObservation } from "../../review/IAutoMovieCliReviewObservation";
import type { FfmpegStaticPath } from "../ffmpeg/FfmpegStaticPath";
import { resolveFfmpeg } from "../ffmpeg/resolveFfmpeg";
import { runFfmpeg } from "../ffmpeg/runFfmpeg";
import { hashFile } from "../file/hashFile";
import { readErrorCode } from "../file/readErrorCode";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";
import type { IResolvedReviewCut } from "./IResolvedReviewCut";
import { captureReviewPick } from "./captureReviewPick";
import { readReviewObservation } from "./readReviewObservation";
import { record } from "./record";
import { sameReviewFile } from "./sameReviewFile";

/** Read and record a review of a published file. */
export async function reviewPublishedFile(
  props: AutoMovieCliReviewTypes.ReviewFileProps,
): Promise<IAutoMovieCliReviewObservation> {
  const { root, options }: AutoMovieCliReviewTypes.ReviewFileProps = props;
  const out: string = path.resolve(
    root,
    options.out ?? path.join("media", "automovie", "review", randomUUID()),
  );

  if (options.type === "replay") {
    const previous: IAutoMovieCliReviewObservation = readReviewObservation(
      await json(path.resolve(root, options.mark)),
    );
    const file: string = path.resolve(root, options.file ?? previous.file);
    const sha256: string = await hashReviewFile(file, previous);
    if (sha256 !== previous.sha256) {
      const replacement: IReadPublishedReviewResult | null =
        await readPublishedReview(file, sha256).catch((): null => null);
      throw new Error(
        `Stale review file at ${file}. Expected SHA-256 ${previous.sha256}. ` +
          `${originalAddress(previous, replacement)}\n` +
          "Supply the original with --file, or explicitly rebind using --file and --at or --from/--to.",
      );
    }
    await replay({ ...props, out, file, mark: previous });
    return previous;
  }

  let previous: IAutoMovieCliReviewObservation | null;
  let note: string;
  if (options.type === "rebind") {
    previous = readReviewObservation(
      await json(path.resolve(root, options.mark)),
    );
    note = options.note ?? previous.note;
  } else {
    previous = null;
    note = options.note;
  }
  // The points to pick: the reviewer's, or a rebound mark's again.
  const pick: IReviewPick | null = readPick(options, previous);
  const file: string = path.resolve(root, options.file);
  const sha256: string = await hashReviewFile(file, previous);
  const report: IReadPublishedReviewResult = await readPublishedReview(
    file,
    sha256,
  );
  if (previous !== null && previous.subject !== report.subject)
    throw new Error(
      `Review rebind needs the same subject, ${previous.subject}, but this delivery reports ${report.subject}`,
    );

  const clock: IAutoMovieReviewClock | null = await readClock(
    report.delivery,
    sha256,
  );
  const observed: IAutoMovieCliReviewObservation["observed"] =
    clock === null ? null : windowAt(clock, options.requested);
  const mark: IAutoMovieCliReviewObservation = {
    version: 1,
    subject: report.subject,
    file: relative(root, file),
    sha256,
    note,
    reviewer: options.reviewer,
    decision: options.decision,
    viewed: options.viewed,
    requested: options.requested,
    observed,
    unavailable:
      observed === null
        ? "The published report does not establish a continuous native video grid"
        : null,
    cut: resolveCut(report.cut, clock, observed),
    previous:
      options.type === "rebind"
        ? relative(root, path.resolve(root, options.mark))
        : null,
  };
  if (pick !== null)
    mark.picks = await drawPicks({
      pick,
      root,
      subject: report.subject,
      // The first decoded frame the mark observes, or the asked second.
      seconds:
        observed === null
          ? options.requested.from
          : timestampSeconds(observed.start),
      out: path.join(out, "pick"),
      capture: props.capture ?? captureReviewPick(root, props.env),
    });
  readReviewObservation(mark);
  await fs.mkdir(out, { recursive: true });
  const receipt: string = path.join(out, "review.json");
  const handle: fs.FileHandle = await fs.open(receipt, "wx");
  try {
    await handle.writeFile(JSON.stringify(mark, null, 2) + "\n", "utf8");
  } catch (cause) {
    await handle.close();
    await fs.unlink(receipt);
    throw cause;
  }
  await handle.close();
  process.stdout.write(
    `review mark: ${receipt}\n${reviewFileImplementationAddress(mark)}\n` +
      (mark.cut.success
        ? `cut: entry ${mark.cut.entry} (${mark.cut.shot})\n`
        : `cut: ${mark.cut.reason}\n`) +
      (previous === null ? "" : `${originalAddress(previous, report)}\n`) +
      (mark.picks === undefined ? "" : describePicks(root, mark.picks)),
  );
  return mark;
}

/**
 * The points to pick and the module to draw them from: the operation's own, or
 * a rebound mark's again. A pick needs one instant and a module.
 */
function readPick(
  options:
    | AutoMovieCliReviewTypes.ICreateMark
    | AutoMovieCliReviewTypes.IRebindMark,
  previous: IAutoMovieCliReviewObservation | null,
): IReviewPick | null {
  const earlier: IAutoMovieCliReviewObservation.IPicks | undefined =
    previous?.picks;
  const points: string | null =
    options.pick ??
    (earlier === undefined
      ? null
      : earlier.points
          .map(
            (point: IAutoMovieInspectionPickPoint): string =>
              `${point.u}:${point.v}`,
          )
          .join(","));
  if (points === null) return null;
  if (options.requested.to !== null)
    throw new Error(
      options.pick === undefined
        ? "The earlier mark picks points, which need one instant; rebind it with --at"
        : "Review --pick needs one instant; select it with --at instead of --from and --to",
    );
  const module: string | null = options.module ?? earlier?.module ?? null;
  if (module === null)
    throw new Error(
      "Review --pick draws the subject; name its module with --module",
    );
  return {
    points,
    module,
    props:
      options.module === undefined
        ? (earlier?.props ?? null)
        : (options.props ?? null),
  };
}

/**
 * Draw the one capture cell of a pick: the `film` view of the subject at the
 * marked second, asking only the points, through `capture`; then take the
 * picks and the record's digest from the record it wrote.
 */
async function drawPicks(
  props: IDrawPicksProps,
): Promise<IAutoMovieCliReviewObservation.IPicks> {
  const { pick, root }: IDrawPicksProps = props;
  const captured: AutoMovieCliReviewTypes.IPickCaptureRecord =
    await props.capture([
      "--module",
      pick.module,
      ...(pick.props === null ? [] : ["--props", pick.props]),
      "--out",
      props.out,
      "--subject",
      props.subject,
      "--at",
      String(props.seconds),
      "--views",
      "film",
      "--pick",
      pick.points,
    ]);
  // The record keeps its request as text entries and each pick its own point.
  const written: unknown = JSON.parse(captured.text);
  const row: unknown =
    record(written) && Array.isArray(written.rows) && written.rows.length === 1
      ? written.rows[0]
      : null;
  const entry: unknown =
    record(written) && Array.isArray(written.request)
      ? written.request.find(
          (item: unknown): boolean => Array.isArray(item) && item[0] === "pick",
        )
      : undefined;
  const asked: number =
    Array.isArray(entry) && typeof entry[1] === "string"
      ? entry[1].split(",").length
      : 0;
  const {
    AutoMovieEngineCaptureRecord,
  }: typeof import("@automovie/engine") = await import("@automovie/engine");
  const results: IAutoMovieInspectionPick[] | null =
    record(row) && row.success === true
      ? AutoMovieEngineCaptureRecord.picks(row.picks)
      : null;
  if (results === null || asked === 0 || results.length !== asked)
    throw new Error(
      `The pick capture record ${captured.file} does not hold one drawn cell answering every point`,
    );
  return {
    source: "current-source",
    points: results.map(
      (result: IAutoMovieInspectionPick): IAutoMovieInspectionPickPoint => ({
        ...result.point,
      }),
    ),
    seconds: props.seconds,
    module: pick.module,
    props: pick.props,
    record: relative(root, captured.file),
    sha256: await hashFile(captured.file),
    results,
  };
}

/**
 * The receipt's lines for a mark's picks: their scope, the record that
 * reproduces them, and each point's hits nearest first.
 */
function describePicks(
  root: string,
  picks: IAutoMovieCliReviewObservation.IPicks,
): string {
  return [
    `picks: ${picks.source}. They describe the production as it builds now at ${picks.seconds} s; that the same source drew the delivered file is not proven unless its render report proves it.`,
    `pick record: ${path.join(root, picks.record)} sha256 ${picks.sha256}`,
    ...picks.results.map(
      (result: IAutoMovieInspectionPick, index: number): string =>
        `pick ${index + 1} at ${result.point.u}:${result.point.v}: ` +
        (result.hits.length === 0
          ? "nothing drawn"
          : result.hits
              .map(
                (hit: IAutoMovieInspectionPick["hits"][number]): string =>
                  `${hit.path} (node ${hit.node}${hit.bone === null ? "" : `, bone ${hit.bone.name}`})`,
              )
              .join(", then ")) +
        (result.skipped.length === 0
          ? ""
          : `; not read: ${result.skipped.join(", ")}`),
    ),
  ]
    .map((line: string): string => `${line}\n`)
    .join("");
}

async function hashReviewFile(
  file: string,
  previous: IAutoMovieCliReviewObservation | null,
): Promise<string> {
  try {
    return await hashFile(file);
  } catch (cause) {
    if (previous === null || readErrorCode(cause) !== "ENOENT") throw cause;
    throw new Error(
      `Original review file is unavailable at ${file}. ${originalAddress(previous, null)}\n` +
        "Supply its archived copy with --file, or explicitly rebind using --file and --at or --from/--to.",
      { cause },
    );
  }
}

/**
 * Native clock terms verified by the successful delivery's continuous decode.
 */
interface IAutoMovieReviewClock {
  frameCount: number;
  timeBase: IAutoMovieDeliveryContentAudit.Ratio;
  ticksPerFrame: number;
}

/**
 * Verifies the render report corresponds to the current file.
 */
async function readPublishedReview(
  file: string,
  sha256: string,
): Promise<IReadPublishedReviewResult> {
  const report: unknown = await json(
    path.join(path.dirname(file), "render-report.json"),
  );
  if (
    !record(report) ||
    report.status !== "published" ||
    typeof report.video !== "string" ||
    path.basename(report.video) !== report.video ||
    typeof report.subject !== "string" ||
    report.subject.trim() === "" ||
    !record(report.source) ||
    report.source.sha256 !== sha256 ||
    !(await sameReviewFile(path.join(path.dirname(file), report.video), file))
  )
    throw new Error(
      `Review needs a published render-report.json matching the video name and SHA-256 beside ${file}`,
    );
  return {
    subject: report.subject,
    delivery: report.delivery,
    cut: report.cut,
  };
}

/**
 * Reads the complete native grid already established on the same encoded bytes.
 */
async function readClock(
  delivery: unknown,
  sha256: string,
): Promise<IAutoMovieReviewClock | null> {
  const {
    AutoMovieEngineFrameClock,
  }: typeof import("@automovie/engine") = await import("@automovie/engine");
  if (
    !record(delivery) ||
    !record(delivery.source) ||
    delivery.source.sha256 !== sha256 ||
    !record(delivery.expected) ||
    !positiveInteger(delivery.expected.frameCount) ||
    !AutoMovieEngineFrameClock.isRatio(delivery.expected.frameRate) ||
    !record(delivery.streams) ||
    !record(delivery.streams.video)
  )
    return null;
  const video: Record<string, unknown> = delivery.streams.video;
  if (
    video.success !== true ||
    video.continuous !== true ||
    !record(video.start) ||
    !record(video.end) ||
    video.start.ticks !== 0 ||
    !positiveInteger(video.end.ticks) ||
    !AutoMovieEngineFrameClock.isRatio(video.start.timeBase) ||
    !AutoMovieEngineFrameClock.isRatio(video.end.timeBase) ||
    video.end.timeBase[0] !== video.start.timeBase[0] ||
    video.end.timeBase[1] !== video.start.timeBase[1]
  )
    return null;
  const count: number = delivery.expected.frameCount;
  const timeBase: IAutoMovieDeliveryContentAudit.Ratio = video.start.timeBase;
  const rate: IAutoMovieDeliveryContentAudit.Ratio =
    delivery.expected.frameRate;
  const ticksPerFrame: number | null = AutoMovieEngineFrameClock.ticksPerFrame(
    timeBase,
    rate,
  );
  if (
    ticksPerFrame === null ||
    AutoMovieEngineFrameClock.boundary(count, ticksPerFrame) !== video.end.ticks
  )
    return null;
  return { frameCount: count, timeBase, ticksPerFrame };
}

/**
 * Resolves a point or interval to the decoded frames intersecting its scope.
 */
function windowAt(
  clock: IAutoMovieReviewClock,
  requested: IAutoMovieCliReviewObservation["requested"],
): NonNullable<IAutoMovieCliReviewObservation["observed"]> {
  const end: number = reviewFileImplementationSeconds(clock, clock.frameCount);
  if (requested.from >= end || (requested.to !== null && requested.to > end))
    throw new Error(
      `Review position lies outside the published film's 0–${end} s`,
    );
  const firstBoundary: number = firstBoundaryAtOrAfter(clock, requested.from);
  const firstFrame: number =
    reviewFileImplementationSeconds(clock, firstBoundary) === requested.from
      ? firstBoundary
      : firstBoundary - 1;
  const endFrame: number =
    requested.to === null
      ? firstFrame + 1
      : firstBoundaryAtOrAfter(clock, requested.to);
  return {
    firstFrame,
    endFrame,
    frameCount: clock.frameCount,
    start: {
      ticks: firstFrame * clock.ticksPerFrame,
      timeBase: clock.timeBase,
    },
    end: { ticks: endFrame * clock.ticksPerFrame, timeBase: clock.timeBase },
  };
}

/**
 * Finds the first native clock boundary at or above a film second.
 */
function firstBoundaryAtOrAfter(
  clock: IAutoMovieReviewClock,
  time: number,
): number {
  let first: number = 0;
  let last: number = clock.frameCount;
  while (first < last) {
    const middle: number = first + Math.floor((last - first) / 2);
    if (reviewFileImplementationSeconds(clock, middle) < time) first = middle + 1;
    else last = middle;
  }
  return first;
}

/**
 * Seconds relative to the published presentation zero, derived from native
 * ticks.
 */
function reviewFileImplementationSeconds(clock: IAutoMovieReviewClock, frame: number): number {
  return timestampSeconds({
    ticks: frame * clock.ticksPerFrame,
    timeBase: clock.timeBase,
  });
}

/**
 * Seconds represented by an exact timestamp, for display and request lookup.
 */
function timestampSeconds(
  time: IAutoMovieDeliveryContentAudit.ITimestamp,
): number {
  return (time.ticks * time.timeBase[0]) / time.timeBase[1];
}

/**
 * Identifies the one authored occurrence or exposes a cut boundary or overlap.
 */
function resolveCut(
  cut: unknown,
  clock: IAutoMovieReviewClock | null,
  observed: IAutoMovieCliReviewObservation["observed"],
): IAutoMovieCliReviewObservation["cut"] {
  if (
    !Array.isArray(cut) ||
    cut.length === 0 ||
    clock === null ||
    observed === null
  )
    return {
      success: false,
      type: "unavailable",
      reason: "No verified cut for this review window",
    };
  const start: number = reviewFileImplementationSeconds(
    clock,
    observed.firstFrame,
  );
  const end: number = reviewFileImplementationSeconds(clock, observed.endFrame);
  let selected: IResolveCutSelected | null = null;
  let nextFrame: number = 0;
  let touching: number = 0;
  for (const entry of cut as unknown[]) {
    if (
      !record(entry) ||
      !whole(entry.entry) ||
      typeof entry.shot !== "string" ||
      entry.shot.trim() === "" ||
      !nonnegative(entry.start) ||
      !nonnegative(entry.played) ||
      !Array.isArray(entry.liveFrames) ||
      entry.liveFrames.length !== 2 ||
      !whole(entry.liveFrames[0]) ||
      !whole(entry.liveFrames[1]) ||
      entry.liveFrames[0] !== nextFrame ||
      entry.liveFrames[1] < nextFrame
    )
      return {
        success: false,
        type: "unavailable",
        reason: "The published cut is incomplete",
      };
    nextFrame = entry.liveFrames[1];
    if (entry.start < end && start < entry.start + entry.played) touching++;
    if (
      entry.liveFrames[0] <= observed.firstFrame &&
      observed.endFrame <= entry.liveFrames[1]
    )
      selected = { entry: entry.entry, shot: entry.shot };
  }
  if (nextFrame !== clock.frameCount)
    return {
      success: false,
      type: "unavailable",
      reason: "The published cut does not cover the decoded frames",
    };
  return selected === null || touching !== 1
    ? {
        success: false,
        type: "ambiguous",
        reason: "The marked window crosses an edit or transition",
      }
    : { success: true, ...selected };
}

/**
 * Extracts a few adjacent stills from the verified original, using the file
 * capture planner.
 */
async function replay(props: IReplayProps): Promise<void> {
  const { mark, root, out, file }: IReplayProps = props;
  process.stdout.write(
    `review source: ${file}\n${reviewFileImplementationAddress(mark)}\n`,
  );
  if (mark.observed === null) return;
  const {
    firstFrame,
    endFrame,
    frameCount,
  }: IAutoMovieCliReviewObservation.IObserved = mark.observed;
  const frames: number[] = [
    ...new Set([
      Math.max(0, firstFrame - 1),
      firstFrame,
      endFrame - 1,
      Math.min(frameCount - 1, endFrame),
    ]),
  ];
  const render: typeof Render = loadProductionDependency<typeof Render>(
    root,
    "@automovie/render",
  );
  const ffmpeg: string = resolveFfmpeg({
    env: props.env,
    load: (id: "ffmpeg-static"): FfmpegStaticPath =>
      loadProductionDependency<FfmpegStaticPath>(root, id),
  });
  await fs.mkdir(out, { recursive: true });
  const directory: string = await fs.mkdtemp(path.join(out, "frames-"));
  try {
    await runFfmpeg(
      ffmpeg,
      render.AutoMovieRenderCapture.planVideoFrames({
        file,
        frames,
        directory,
      }),
    );
    if ((await hashFile(file)) !== mark.sha256)
      throw new Error("The reviewed file changed during capture");
    const paths: string[] = frames.map((_: number, index: number): string =>
      path.join(directory, "s" + index.toString().padStart(5, "0") + ".png"),
    );
    for (const output of paths)
      if (!(await fs.stat(output)).isFile())
        throw new Error(`The decoder did not write ${output}`);
    process.stdout.write(
      paths
        .map(
          (output: string, index: number): string =>
            `frame ${frames[index]}: ${output}\n`,
        )
        .join(""),
    );
  } catch (cause) {
    await fs.rm(directory, { recursive: true });
    throw cause;
  }
}

/**
 * A short display address keeps the request distinct from native frame
 * coverage.
 */
function reviewFileImplementationAddress(mark: IAutoMovieCliReviewObservation): string {
  const { requested, observed }: IAutoMovieCliReviewObservation = mark;
  const position: string =
    requested.to === null
      ? `requested ${requested.from} s`
      : `requested ${requested.from}–${requested.to} s`;
  if (observed === null) return `${position}. ${mark.unavailable}`;
  const frames: string =
    observed.endFrame - observed.firstFrame === 1
      ? `Frame ${observed.firstFrame}`
      : `Frames ${observed.firstFrame}–${observed.endFrame - 1}`;
  return `${position}. ${frames}, PTS ${observed.start.ticks}–${observed.end.ticks} at ${observed.start.timeBase.join("/")} s per tick`;
}

/**
 * Reports the old address and any verified absence from a replacement cut.
 */
function originalAddress(
  old: IAutoMovieCliReviewObservation,
  replacement: IOriginalAddressReplacement | null,
): string {
  const description: string = `Original ${old.file}, ${reviewFileImplementationAddress(old)}.`;
  if (!old.cut.success) return `${description} Cut: ${old.cut.reason}.`;
  const { entry, shot }: IResolvedReviewCut = old.cut;
  const occurrence: string = `${description} Cut: entry ${entry} (${shot}).`;
  return replacement?.subject === old.subject &&
    Array.isArray(replacement.cut) &&
    replacement.cut.length > 0 &&
    replacement.cut.every(
      (item: unknown): boolean =>
        record(item) &&
        typeof item.shot === "string" &&
        item.shot.trim() !== "" &&
        item.shot !== shot,
    )
    ? `${occurrence} Shot ${shot} is absent from the replacement cut.`
    : occurrence;
}

/**
 * Reads JSON with a useful filename on a missing or malformed record.
 */
async function json(file: string): Promise<unknown> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (cause) {
    throw new Error(`Could not read review evidence at ${file}`, { cause });
  }
}

/**
 * Production-relative when possible, with stable slash syntax on disk.
 */
function relative(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join("/");
}

/**
 * A positive safe integer clock term.
 */
function positiveInteger(value: unknown): value is number {
  return whole(value) && value > 0;
}

/**
 * A nonnegative safe integer frame or occurrence index.
 */
function whole(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/**
 * A nonnegative film second.
 */
function nonnegative(value: unknown): value is number {
  return typeof value === "number" && value >= 0;
}

interface IReadPublishedReviewResult {
  subject: string;
  delivery: unknown;
  cut: unknown;
}

interface IResolveCutSelected {
  entry: number;
  shot: string;
}

interface IReplayProps {
  root: string;
  env: Readonly<Record<string, string | undefined>>;
  out: string;
  file: string;
  mark: IAutoMovieCliReviewObservation;
}

interface IOriginalAddressReplacement {
  subject: string;
  cut: unknown;
}

/**
 * The points a mark picks and what draws them.
 */
interface IReviewPick {
  /**
   * The points as the `pick` request key spells them.
   */
  points: string;

  /**
   * The subject module, production-relative.
   */
  module: string;

  /**
   * The props file handed to the module, or null for none.
   */
  props: string | null;
}

/**
 * One pick's cell: the points, the subject and second, and where it goes.
 */
interface IDrawPicksProps {
  /**
   * The points and module.
   */
  pick: IReviewPick;

  /**
   * The production root.
   */
  root: string;

  /**
   * The published subject's name.
   */
  subject: string;

  /**
   * The film second drawn.
   */
  seconds: number;

  /**
   * The capture folder, inside the mark's own.
   */
  out: string;

  /**
   * The capture that draws the cell.
   */
  capture: AutoMovieCliReviewTypes.PickCapture;
}
