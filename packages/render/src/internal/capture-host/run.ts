import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureCell,
  IAutoMovieCaptureCellRecord,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureDrawing,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionTrail,
  IAutoMovieRasterImage,
  IAutoMovieResult,
  IAutoMovieRunCaptureProps,
} from "@automovie/interface";

import type { CaptureJournalDrawnRow } from "../capture-evidence/CaptureJournalDrawnRow";
import type { ICaptureJournal } from "../capture-evidence/ICaptureJournal";
import type { ICaptureJournalReuse } from "../capture-evidence/ICaptureJournalReuse";
import { openCaptureJournal } from "../capture-evidence/openCaptureJournal";
import { markCaptureCell } from "../capture-layout/markCaptureCell";
import { scaleCaptureLabels } from "../capture-layout/scaleCaptureLabels";
import { reduceInspectionEpisodes } from "../diagnostic-overlays/reduceInspectionEpisodes";
import { DRAWN_AHEAD } from "../draw-session/DRAWN_AHEAD";
import { matchInspectionPath } from "../inspection-identity/matchInspectionPath";
import type { IRasterSheet } from "../raster-processing/IRasterSheet";
import { addRasterSheetFrame } from "../raster-processing/addRasterSheetFrame";
import { createRasterSheet } from "../raster-processing/createRasterSheet";
import { digestRasterBytes } from "../raster-processing/digestRasterBytes";
import { encodeRasterPng } from "../raster-processing/encodeRasterPng";
import { hashRasterImage } from "../raster-processing/hashRasterImage";
import { stampRasterLabel } from "../raster-processing/stampRasterLabel";
import type { ICaptureCellRequest } from "./ICaptureCellRequest";
import { compareRounds } from "./compareRounds";
import { flushFullCaptureSheet } from "./flushFullCaptureSheet";
import { formatCapturePlanRequest } from "./formatCapturePlanRequest";

/**
 * Draw a planned capture through the host's draw function and write its
 * stills, contact sheets and record into its opened folder, so every rule of
 * a capture runs the same in a Node host, a page and a test.
 *
 * Cells are asked for in plan order, at most `DRAWN_AHEAD` beyond the one the
 * run writes, so the host draws the next cells while one is stamped, encoded
 * and written, and the page places one while it reads another back. Every
 * still, row, sheet and journal entry is still written in plan order, so the
 * folder is the one a run drawing a cell at a time leaves. A drawn still gets
 * its labels stamped at their anchors, at a scale that keeps a label's font
 * pixel at least one sheet pixel after the still is reduced into its cell, and
 * is written as `<cell name>.png` with its content hash, RGB except a
 * `graphics` still, which keeps its straight alpha as RGBA. A cell whose draw
 * throws, or returns a picture that is not the subject's raster, is recorded
 * with the cause and stands on the sheet as a marked cell, and the run
 * continues. Sheets are written as `sheet-001.png` onwards as each fills.
 * Diagnostics supplied by the drawn cells are reduced in film time for the
 * record. A drawn cell can also retain its selected source-backed trail
 * samples with their own exact clocks. With a `compare` round,
 * `compareCaptureRounds` follows at `match` and diffs those findings against
 * the earlier record's. The record comes last.
 *
 * With `resume`, each drawn still gets a sealed `<cell>.resume.json` entry
 * naming the capture's identity. With `reuse` and a folder opened with
 * `resume`, a cell whose entry and still prove the same capture is not drawn:
 * each cell's entry is checked, in plan order, before its draw is asked for.
 * Any other cell is drawn. The entries are removed before the record, so a
 * resumed folder is byte-identical to an uninterrupted one.
 *
 * Files are touched in the order `AutoMovieRenderCaptureFolder` states: the
 * host opens the folder for the plan's round and compared round, which checks
 * both before anything is deleted; every still and sheet is claimed in a
 * `running` record before the first is written, the comparison's files are
 * claimed before it writes, and the `complete` record is written last. It
 * rejects a folder opened for another round, a failed journal check and a
 * storage failure, leaving a record that owns every file written so far. It
 * asks for no draw once it has failed, and the draws already asked for settle
 * before it rejects, so nothing draws after the failure is reported.
 *
 * ```ts
 * const plan = planCapture({ request, subject, cuts: [] });
 * const folder = await AutoMovieRenderCaptureFolder.open({
 *   storage: fs,
 *   root: "media/capture",
 *   round: request.round,
 *   compare: request.compare,
 * });
 * const record = await runCapture({
 *   plan,
 *   draw,
 *   folder,
 *   revision,
 *   match: "cell",
 * });
 * ```
 */
export async function run(
  props: IAutoMovieRunCaptureProps,
): Promise<IAutoMovieResult<IAutoMovieCaptureCompleteRecord, IAutoMovieCaptureAdmissionError>> {
  const { plan } = props;
  const { layout, subject, request } = plan;
  const { folder } = props;
  if (folder.round !== request.round || folder.compare !== request.compare)
    throw new Error(
      `The capture folder was opened for round ${folder.round ?? "none"} compared with ${folder.compare ?? "none"}, but the plan asks for ${request.round ?? "none"} compared with ${request.compare ?? "none"}`,
    );

  // Claim every still, sheet and journal entry before the first is written.
  const journal: ICaptureJournal | null =
    props.resume === undefined ? null : openCaptureJournal(props, props.resume);
  const sheetNames: string[] = Array.from(
    { length: layout.sheets },
    (_: unknown, index: number): string =>
      `sheet-${String(index + 1).padStart(3, "0")}.png`,
  );
  await folder.claim([
    ...plan.cells.map(
      (cell: IAutoMovieCaptureCell): string => `${cell.name}.png`,
    ),
    ...sheetNames,
    ...(journal?.names ?? []),
  ]);

  // A label's font pixel stays at least one sheet pixel once the still is reduced into its cell.
  const labelScale: number = scaleCaptureLabels(subject, layout);

  // Each cell's journal check and draw request follow the previous cell's
  // request, so reuse and draws keep plan order while the draws overlap. A
  // failed journal check fails every later request, which the run reports
  // when it reaches the cell.
  let previous: Promise<unknown> = Promise.resolve();
  let failed: boolean = false;
  function ask(cell: IAutoMovieCaptureCell): Promise<ICaptureCellRequest> {
    const asked: Promise<ICaptureCellRequest> = previous.then(
      async (): Promise<ICaptureCellRequest> => {
        const reused: ICaptureJournalReuse | null = failed
          ? null
          : ((await journal?.reuse(cell)) ?? null);
        if (reused !== null) return { type: "reused", reused };
        if (failed)
          throw new Error(`The capture failed before cell ${cell.name}`);
        // Asked before this request resolves, so before the next cell's.
        const drawing: Promise<IAutoMovieCaptureDrawing> = (async (): Promise<
          IAutoMovieCaptureDrawing
        > => props.draw(cell))();
        // The run reads a refusal when it reaches the cell.
        void drawing.catch((): undefined => undefined);
        return { type: "drawn", drawing };
      },
    );
    void asked.catch((): undefined => undefined);
    previous = asked;
    return asked;
  }

  // Stamp, write and lay each cell in plan order, its draw asked for ahead.
  const rows: IAutoMovieCaptureCellRecord[] = [];
  const packets: IAutoMovieInspectionDiagnostics[] = [];
  const sheets: string[] = [];
  let sheet: IRasterSheet | null = null;
  const asking: Promise<ICaptureCellRequest>[] = plan.cells
    .slice(0, DRAWN_AHEAD)
    .map((cell: IAutoMovieCaptureCell): Promise<ICaptureCellRequest> =>
      ask(cell),
    );
  try {
    for (const [index, cell] of plan.cells.entries()) {
      // This cell's request, then the one `DRAWN_AHEAD` beyond it, which the
      // host draws while this one is waited on and written.
      const asked: ICaptureCellRequest = await asking.shift()!;
      const ahead: IAutoMovieCaptureCell | undefined =
        plan.cells[index + DRAWN_AHEAD];
      if (ahead !== undefined) asking.push(ask(ahead));
      const place: Pick<
        IAutoMovieCaptureCellRecord,
        "sheet" | "row" | "column"
      > = {
        sheet: sheetNames[Math.floor(cell.index / layout.perSheet)]!,
        row: Math.floor((cell.index % layout.perSheet) / layout.columns),
        column: (cell.index % layout.perSheet) % layout.columns,
      };
      const fixed: Pick<
        IAutoMovieCaptureCellRecord,
        | "index"
        | "name"
        | "selection"
        | "time"
        | "view"
        | "pass"
        | "label"
        | "stage"
      > = {
        index: cell.index,
        name: cell.name,
        selection: cell.selection,
        time: cell.time,
        view: cell.view,
        pass: cell.pass,
        label: cell.label,
        ...(cell.stage === undefined ? {} : { stage: cell.stage.id }),
      };
      sheet ??= createRasterSheet(
        layout.perSheet,
        layout.columns,
        layout.cell.width,
        layout.cell.height,
        layout.reduction,
        layout.lines,
      );

      // A proven still stands in for its draw. Writing its own bytes back
      // keeps the folder's write order, and so the record's file list, as an
      // uninterrupted run leaves it.
      if (asked.type === "reused") {
        const reused: ICaptureJournalReuse = asked.reused;
        await folder.write(reused.row.file, reused.bytes);
        if (reused.diagnostics !== undefined) packets.push(reused.diagnostics);
        rows.push(reused.row);
        addRasterSheetFrame(sheet, reused.picture, cell.caption);
        sheet = await flushFullCaptureSheet(
          sheet,
          cell,
          folder,
          sheets,
          sheetNames,
          plan,
        );
        continue;
      }

      let drawing: IAutoMovieCaptureDrawing;
      let packet: IAutoMovieInspectionDiagnostics | undefined;
      try {
        drawing = await asked.drawing;
        if (
          drawing.picture.width !== subject.width ||
          drawing.picture.height !== subject.height
        )
          throw new Error(
            `the draw returned ${drawing.picture.width}x${drawing.picture.height} pixels where the subject is ${subject.width}x${subject.height}`,
          );
        const { diagnostics } = drawing;
        if (diagnostics !== undefined) {
          const outputFrame: number | undefined =
            cell.time.frame ?? undefined;
          const { time } = diagnostics;
          if (
            time.filmTime !== cell.time.seconds ||
            (time.outputFrame !== undefined &&
              time.outputFrame !== outputFrame)
          )
            throw new Error(
              `Inspection diagnostics do not match cell ${cell.name} at ${cell.time.seconds} s.`,
            );
          packet =
            outputFrame === undefined
              ? diagnostics
              : {
                  ...diagnostics,
                  time: { ...time, outputFrame },
                };
          packets.push(packet);
        }
      } catch (error) {
        const cause: string =
          error instanceof Error ? error.message : String(error);
        rows.push({ ...fixed, ...place, success: false, cause });
        addRasterSheetFrame(
          sheet,
          markCaptureCell(layout.cell),
          `${cell.caption} not drawn`,
        );
        sheet = await flushFullCaptureSheet(
          sheet,
          cell,
          folder,
          sheets,
          sheetNames,
          plan,
        );
        continue;
      }
      const picture: IAutoMovieRasterImage = drawing.picture;
      for (const label of drawing.labels)
        stampRasterLabel(picture, label.text, labelScale, label);
      const file: string = `${cell.name}.png`;
      // The graphics plate keeps its straight alpha as the compositing matte.
      const bytes: Uint8Array = await encodeRasterPng(picture, {
        alpha: cell.pass === "graphics",
      });
      await folder.write(file, bytes);
      const patterns: readonly string[] = cell.request.trail;
      const motionTrails: IAutoMovieInspectionTrail[] | undefined =
        patterns.length === 0
          ? undefined
          : drawing.motionTrails?.filter(
              (trail: IAutoMovieInspectionTrail): boolean =>
                trail.motion !== undefined &&
                patterns.some((pattern: string): boolean =>
                  matchInspectionPath(trail.path, pattern),
                ),
            );
      const row: CaptureJournalDrawnRow = {
        ...fixed,
        ...place,
        success: true,
        file,
        hash: hashRasterImage(picture),
        fileSha256: digestRasterBytes(bytes).slice("sha256:".length),
        backend: drawing.backend ?? null,
        camera: drawing.camera ?? null,
        repeat: drawing.repeat ?? null,
        resolved: drawing.resolved ?? null,
        ...(motionTrails !== undefined && motionTrails.length !== 0
          ? { motionTrails }
          : {}),
        ...(drawing.droppedLabels === undefined
          ? {}
          : { droppedLabels: drawing.droppedLabels }),
        ...(drawing.picks === undefined ? {} : { picks: drawing.picks }),
      };
      rows.push(row);
      // The entry follows its still, so a kill between them leaves a still no
      // entry vouches for.
      await journal?.record(cell, row, packet);
      addRasterSheetFrame(sheet, picture, cell.caption);
      sheet = await flushFullCaptureSheet(
        sheet,
        cell,
        folder,
        sheets,
        sheetNames,
        plan,
      );
    }
  } catch (error) {
    // No further draw is asked for, and the draws already asked for settle
    // first; their own refusals are not the cause.
    failed = true;
    await Promise.allSettled(
      asking.map(
        (pending: Promise<ICaptureCellRequest>): Promise<unknown> =>
          pending.then(
            (settled: ICaptureCellRequest): Promise<unknown> | undefined =>
              settled.type === "drawn" ? settled.drawing : undefined,
          ),
      ),
    );
    throw error;
  }

  // The findings, which the comparison diffs, then the comparison, then the record.
  const diagnostics: IAutoMovieInspectionDiagnostics.IAudit | undefined =
    packets.length === 0
      ? undefined
      : reduceInspectionEpisodes(
          packets.sort(
            (
              left: IAutoMovieInspectionDiagnostics,
              right: IAutoMovieInspectionDiagnostics,
            ): number => left.time.filmTime - right.time.filmTime,
          ),
        );
  const comparison: Awaited<ReturnType<typeof compareRounds>> | null =
    request.compare === null
      ? null
      : await compareRounds({
          folder,
          round: request.compare,
          rows,
          match: props.match,
          tolerance: request.tolerance,
          budget: request.budget,
          raster: { width: subject.width, height: subject.height },
          ...(diagnostics === undefined ? {} : { diagnostics }),
        });
  // A complete folder holds what an unjournaled capture writes, nothing more.
  await journal?.clear();
  const value: IAutoMovieCaptureCompleteRecord = await folder.close({
    subject: {
      name: subject.name,
      durationSeconds: subject.durationSeconds,
      fps: subject.fps,
      width: subject.width,
      height: subject.height,
    },
    revision: props.revision,
    request: formatCapturePlanRequest(request),
    budget: request.budget,
    layout,
    times: plan.times,
    windows: plan.windows,
    ...(plan.playedCue === undefined ? {} : { playedCue: plan.playedCue }),
    rows,
    sheets,
    comparison: comparison?.value ?? null,
    ...(comparison !== null && !comparison.success ? { comparisonErrors: comparison.errors } : {}),
    video: props.video ?? null,
    section: props.section ?? null,
    ...(diagnostics === undefined ? {} : { diagnostics }),
  });
  return comparison === null ? { success: true, value } : { ...comparison, value };
}
