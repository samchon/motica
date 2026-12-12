import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureCell,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureDrawing,
  IAutoMovieCaptureFolder,
  IAutoMovieCapturePlan,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureSubject,
  IAutoMovieCaptureVideoSource,
  IAutoMovieConstraintError,
  IAutoMovieInspectionViewError,
  IAutoMovieResult,
  IAutoMovieRunVideoCaptureProps,
} from "@automovie/interface";

import type { ICaptureFolder } from "../capture-evidence/ICaptureFolder";
import { createCaptureFolderPort } from "../capture-evidence/createCaptureFolderPort";
import { openCaptureFolder } from "../capture-evidence/openCaptureFolder";
import { planVideoSceneCuts } from "../encoded-media/planVideoSceneCuts";
import { readVideoSceneCuts } from "../encoded-media/readVideoSceneCuts";
import { formatInspectionRequest } from "../inspection-identity/formatInspectionRequest";
import { decodeRasterPng } from "../raster-processing/decodeRasterPng";
import { VIDEO_FILE_VIEW } from "./VIDEO_FILE_VIEW";
import { VIDEO_SCENE_CUT_REPORT } from "./VIDEO_SCENE_CUT_REPORT";
import { VIDEO_STILL_BACKEND } from "./VIDEO_STILL_BACKEND";
import { planCaptureVideoFrames } from "./planCaptureVideoFrames";
import { planRenderCapture } from "./planRenderCapture";
import { refuseCaptureAdmission } from "./refuseCaptureAdmission";
import { run } from "./run";

/**
 * Capture an encoded or generated video file as stills of its own frames: the
 * frames around every cut the file holds and every event the request names,
 * beside an even sampling, through the same folder, sheets, record and
 * comparison as a drawn capture.
 *
 * The steps, each through the injected storage and process runner:
 *
 * 1. Plan the request against the file's clock with no cuts, refusing what the
 *    file cannot give before the folder is touched.
 * 2. Open the folder, run `planVideoSceneCuts` at `request.threshold`, read the
 *    report with `readVideoSceneCuts` and delete it.
 * 3. Plan again with the cuts, so every frame within `request.window` frames of
 *    a cut is planned as an event's are.
 * 4. Run `planVideoFrames` for the planned frames, then let `runCapture` read
 *    each extracted still as its cell's picture, delete the extracted file
 *    and write the still under the cell's name.
 *
 * Each still is captioned by its frame index and estimated sampling second.
 * The exact decoder clock, when `extract` supplies one, keeps the source
 * stream and rational PTS beside the estimated sampling addresses. A planned
 * frame the file does not hold, as when the file is shorter than its stated
 * duration, is a failed cell with the cause, and a comparison against the
 * source's round at `time` matching reports it unmatched. The record lists
 * the file, the threshold and every detected cut with its score, so a file
 * with no cut records zero cuts at the threshold used.
 *
 * It rejects a request for played cues, views, passes, a sweep or an
 * inspection, since a file's pixels are drawn already, and explicit seconds
 * that fall between the file's frames.
 */
export async function runVideo(
  props: IAutoMovieRunVideoCaptureProps,
): Promise<IAutoMovieResult<
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError,
  IAutoMovieCaptureCompleteRecord | null
>> {
  // 1. What a file cannot give is refused before the folder is touched.
  const { request } = props;
  if (request.cue !== undefined)
    return refuseCaptureAdmission(
      "source", "$input.request.cue", request.cue,
      "Frame numbers or times on the encoded source clock.",
      "A video file has no played source cues. Capture its frames by number or time.",
      "Select the file's frames or seconds instead of a played cue.",
    );
  const drawingRequest: "views" | "passes" | "sweep" | "inspection" | undefined =
    request.views.join(";") !== "film" ? "views"
      : request.passes.length !== 1 || request.passes[0] !== "beauty" ? "passes"
      : request.sweep !== null ? "sweep"
      : formatInspectionRequest(request.inspection).length !== 0 ? "inspection"
      : undefined;
  if (drawingRequest !== undefined)
    return refuseCaptureAdmission(
      "source", `$input.request.${drawingRequest}`, request[drawingRequest],
      "The file's already drawn film view without extra drawing options.",
      "A video file's capture takes no views, passes, sweep or inspection: its pixels are drawn already",
      "Use the file's film view with the default beauty pass and omit drawing options.",
    );
  const subject: IAutoMovieCaptureSubject = {
    ...props.subject,
    views: [VIDEO_FILE_VIEW],
    drawables: [],
    marks: [],
  };
  const fileRequest: IAutoMovieCapturePlanRequest = {
    ...request,
    views: [VIDEO_FILE_VIEW],
  };
  function plan(cuts: readonly number[]): ReturnType<typeof planRenderCapture> {
    const planned: ReturnType<typeof planRenderCapture> = planRenderCapture({
      request: fileRequest,
      subject,
      cuts,
    });
    if (!planned.success) return planned;
    const between: IAutoMovieCaptureCell | undefined = planned.value.cells.find(
      (cell: IAutoMovieCaptureCell): boolean => cell.time.frame === null,
    );
    if (between !== undefined)
      return refuseCaptureAdmission(
        "clock", "$input.request.sampling.seconds", between.time.seconds,
        "A time on the native frame grid.",
        `Second ${between.time.seconds} falls between the frames of ${props.file}`,
        "Choose a native frame or an even sampling of the file.",
      );
    return planned;
  }
  const initial: ReturnType<typeof planRenderCapture> = plan([]);
  if (!initial.success) return initial;

  // 2. Detect the cuts.
  const opened: ICaptureFolder = await openCaptureFolder({
    storage: props.storage,
    root: props.root,
    round: request.round,
    compare: request.compare,
  });
  const folder: IAutoMovieCaptureFolder = createCaptureFolderPort(opened);
  await folder.claim([VIDEO_SCENE_CUT_REPORT]);
  await props.run(
    planVideoSceneCuts({
      file: props.file,
      report: `${opened.directory}/${VIDEO_SCENE_CUT_REPORT}`,
      threshold: request.threshold,
      ...(props.streamIndex === undefined
        ? {}
        : { streamIndex: props.streamIndex }),
    }),
  );
  const cuts: IAutoMovieCaptureVideoSource["cuts"] = readVideoSceneCuts(
    new TextDecoder().decode(await folder.read(VIDEO_SCENE_CUT_REPORT)),
  );
  await folder.remove(VIDEO_SCENE_CUT_REPORT);

  // 3. Plan with the cuts, keeping only those within the file's stated duration.
  const times: number[] = cuts
    .map((cut: { seconds: number; score: number }): number => cut.seconds)
    .filter((seconds: number): boolean => seconds <= subject.durationSeconds);
  const replanned: ReturnType<typeof planRenderCapture> =
    times.length === 0 ? initial : plan(times);
  if (!replanned.success) return replanned;
  const planned: IAutoMovieCapturePlan = replanned.value;

  // 4. Extract the planned frames, then capture them as cells.
  const extracted: Map<number, string> = new Map(
    planned.times.map(
      (time: { frame: number | null }, index: number): [number, string] => [
        time.frame!,
        `s${String(index).padStart(5, "0")}.png`,
      ],
    ),
  );
  await folder.claim([...extracted.values()]);
  const selectedFrames: number[] = [...extracted.keys()];
  const extraction: string[] = planCaptureVideoFrames({
    file: props.file,
    frames: selectedFrames,
    directory: opened.directory,
    ...(props.streamIndex === undefined
      ? {}
      : { streamIndex: props.streamIndex }),
    presentation: props.extract !== undefined,
  });
  let presentation: IAutoMovieCaptureVideoSource.IPresentation | undefined;
  if (props.extract === undefined) await props.run(extraction);
  else presentation = await props.extract(extraction, selectedFrames);
  const captured: Awaited<ReturnType<typeof run>> = await run({
    plan: planned,
    folder,
    revision: props.revision,
    match: "time",
    video: {
      file: props.file,
      threshold: request.threshold,
      cuts,
      ...(presentation === undefined ? {} : { presentation }),
    },
    draw: async (
      cell: IAutoMovieCaptureCell,
    ): Promise<IAutoMovieCaptureDrawing> => {
      const name: string = extracted.get(cell.time.frame!)!;
      let bytes: Uint8Array;
      try {
        bytes = await folder.read(name);
      } catch (error) {
        throw new Error(
          `${props.file} has no frame ${cell.time.frame}: ${error instanceof Error ? error.message : String(error)}`,
          { cause: error },
        );
      }
      await folder.remove(name);
      return {
        picture: await decodeRasterPng(bytes),
        labels: [],
        backend: VIDEO_STILL_BACKEND,
      };
    },
  });
  const warnings = [...(replanned.warnings ?? []), ...(captured.warnings ?? [])];
  return { ...captured, ...(warnings.length === 0 ? {} : { warnings }) };
}
