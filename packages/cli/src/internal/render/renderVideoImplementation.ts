import { AutoMovieEngineSound } from "@automovie/engine";
import type {
  IAutoMovieCaptureSubject,
  IAutoMovieControlRecord,
  IAutoMovieDeliveryContentAudit,
  IAutoMovieDialogueLipSync,
  IAutoMovieDrawnVideoResult,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieDeliveryDecodeError,
  IAutoMovieLoudnessMeter,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";
import type {
  IAutoMovieRenderDrawActivity,
  IAutoMovieRenderDrawnVideoProps,
} from "@automovie/render";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import type { AutoMovieCliRender } from "../../render/AutoMovieCliRender";
import type { IDeliveryProfileFinding } from "../delivery/IDeliveryProfileFinding";
import { auditDeliveryProfile } from "../delivery/auditDeliveryProfile";
import { decodeDelivery } from "../delivery/decodeDelivery";
import { planDeliveryRawPipeDecode } from "../delivery/planDeliveryRawPipeDecode";
import { readDeliveryDecode } from "../delivery/readDeliveryDecode";
import { runDeliveryReferenceDecode } from "../delivery/runDeliveryReferenceDecode";
import { runDeliverySourceAudioDecode } from "../delivery/runDeliverySourceAudioDecode";
import type { IFfmpegPipe } from "../ffmpeg/IFfmpegPipe";
import { openFfmpegPipe } from "../ffmpeg/openFfmpegPipe";
import { runFfmpeg } from "../ffmpeg/runFfmpeg";
import { hashBytes } from "../file/hashBytes";
import { readErrorCode } from "../file/readErrorCode";
import { readProductionRevision } from "../production/readProductionRevision";
import { auditAlphaSamples } from "./auditAlphaSamples";
import { listReleaseFindings } from "./listReleaseFindings";
import { openRenderCheckpoint } from "./openRenderCheckpoint";
import { publishRenderAttempt } from "./publishRenderAttempt";
import { releaseRenderOutput } from "./releaseRenderOutput";
import { reserveRenderOutput } from "./reserveRenderOutput";
import { writeRenderReportJson } from "./writeRenderReportJson";
import { PRODUCTION_RENDER_SPEC } from "./PRODUCTION_RENDER_SPEC";

/**
 * Renders one subject and publishes an approved film beside its shared report.
 * Every measurable audit runs on the drawn frames or the exact staged encoded
 * bytes. The decoded audio's integrated loudness and true peak, measured by the
 * production render's BS.1770-5 meter, must meet the targets the sound-list mix
 * applied or, for a supplied soundtrack, the declared loudness intent, and a
 * phoneme-driven line whose lip-sync lag, measured against the mouth the
 * subject read on each drawn frame, fails the report's verdict blocks. The
 * encoded file must also carry its declared picture profile and, with a
 * soundtrack, the AAC profile, or no audio track without one
 * (`auditDeliveryProfile`); a mismatch blocks like a blocking audit
 * finding and the report's `profile` records each field with its expected and
 * observed values. A blocked attempt replaces the report and preserves the
 * former film; its own encoded file is kept beside them as `film.blocked.mp4`
 * (`film.blocked.mov` for a layer), named by the report's `candidate`, so the
 * refused cut can be watched, and a later published or failed attempt removes
 * it. A failed encode still reports the frames and scene inspection already
 * drawn. If the approved film or its report cannot be installed, the
 * former film is put back, so the film and report on disk always come from the
 * same attempt.
 *
 * With `passes`, every frame is also drawn in those guide passes and written
 * under `<out>/controls/` with `record.json`, whose `filmSha256` is the
 * report's `source.sha256`; the folder is staged and installed in the same
 * publish step as the film, so a blocked or failed attempt keeps the former
 * `controls/` with the former film.
 *
 * With `background` `transparent`, the beauty pass is drawn over a transparent
 * background and its straight-alpha PNG frames are wrapped unencoded into
 * `film.mov` in `media/automovie/<film>/transparent` by default, so a layer
 * attempt never replaces the film's report. The layer carries no audio: the
 * film's required soundtrack is not expected, none is passed to the wrap and
 * the report's `layer` says so. The black check, which reads a transparent
 * frame as black, does not block; the profile check is replaced by
 * `auditAlphaSamples`, which requires one sample per drawn frame matching each
 * frame's PNG bytes.
 */
export async function renderVideoImplementation(
  props: AutoMovieCliRender.IRenderVideoInput,
  run: AutoMovieCliRender.RunFfmpeg = runFfmpeg,
): Promise<IAutoMovieResult<AutoMovieCliRender.IRenderVideoResult, AutoMovieCliRender.IRenderError, AutoMovieCliRender.IRenderFailureOutput | null>> {
  const started: number = performance.now();
  const progress: IRenderProgress = {
    requested: null,
    acknowledged: null,
    frameCount: null,
    elapsedMilliseconds: 0,
  };
  let accepting: boolean = true;
  // Frames are asked for ahead of the one written, so several requests wait
  // at once; the report names the oldest, which a stopped attempt was blocked
  // on, and a pass takes the frame whose film second it draws.
  const waiting: IAutoMovieRenderDrawActivity.IRequested[] = [];
  const frameAtSecond: Map<number, number> = new Map();
  let latest: IAutoMovieRenderDrawActivity.IRequested | null = null;
  function observe(activity: IAutoMovieRenderDrawActivity): void {
    if (!accepting) return;
    if (activity.frameCount !== undefined)
      progress.frameCount = activity.frameCount;
    if (
      activity.stage === "draw-frame" &&
      activity.frame !== undefined &&
      activity.seconds !== undefined
    )
      frameAtSecond.set(activity.seconds, activity.frame);
    const frame: number | undefined =
      activity.stage === "draw-pass" && activity.seconds !== undefined
        ? frameAtSecond.get(activity.seconds)
        : undefined;
    const receipt: IAutoMovieRenderDrawActivity =
      frame === undefined ? activity : { ...activity, frame };
    if (receipt.type === "requested") {
      waiting.push(receipt);
      latest = receipt;
    } else {
      const index: number = waiting.findIndex(
        (request: IAutoMovieRenderDrawActivity.IRequested): boolean =>
          request.stage === receipt.stage &&
          request.frame === receipt.frame &&
          request.seconds === receipt.seconds &&
          request.pass === receipt.pass,
      );
      if (index !== -1) waiting.splice(index, 1);
      progress.acknowledged = receipt;
    }
    progress.requested = waiting[0] ?? latest;
    props.observe?.(receipt);
  }
  let operationStarted: number = started;
  function request(stage: IAutoMovieRenderDrawActivity["stage"]): void {
    operationStarted = performance.now();
    observe({ type: "requested", stage });
  }
  function acknowledge(stage: IAutoMovieRenderDrawActivity["stage"]): void {
    return observe({
      type: "acknowledged",
      stage,
      elapsedMilliseconds: performance.now() - operationStarted,
    });
  }

  let session: AutoMovieCliRender.IRenderVideoSession | undefined;
  let mountFailure: unknown;
  let checkpoint: Awaited<ReturnType<typeof openRenderCheckpoint>> | undefined;
  function open(): Promise<AutoMovieCliRender.IRenderVideoSession> {
    return props.host.session({
      subject: props.subject,
      props: props.props,
      observe,
    });
  }
  request("mount");
  try {
    if (props.checkpoint !== undefined)
      checkpoint = await openRenderCheckpoint(
        props,
        props.checkpoint,
        PRODUCTION_RENDER_SPEC,
        open,
      );
    session = checkpoint?.session ?? (await open());
    acknowledge("mount");
  } catch (cause) {
    accepting = false;
    mountFailure = cause;
    const opened: AutoMovieCliRender.IRenderVideoSession | undefined = session;
    session = undefined;
    if (opened !== undefined)
      await opened.close().catch((closeFailure: unknown): void => {
        mountFailure = new AggregateError(
          [cause, closeFailure],
          "Draw session failed while reporting its mount",
        );
      });
  }
  const name: string | null = session?.subject.name ?? props.subject;
  const intent: IAutoMovieCaptureSubject["delivery"] =
    session?.subject.delivery;
  // A failed mount reports beside the output only when that folder is known:
  // given, or named by a requested subject name that is one path segment.
  if (
    session === undefined &&
    props.out === undefined &&
    (name === null ||
      name === "" ||
      name === "." ||
      name === ".." ||
      /[\\/:]/u.test(name))
  )
    return {
      success: false,
      value: null,
      errors: [renderDeliveryFailure("mount", mountFailure)],
    };

  // A transparent layer has its own folder, so its attempts never replace the
  // report of the film in `videos/`.
  const transparent: boolean = props.background === "transparent";
  const file: "film.mp4" | "film.mov" = transparent ? "film.mov" : "film.mp4";
  const refused: "film.blocked.mp4" | "film.blocked.mov" = transparent
    ? "film.blocked.mov"
    : "film.blocked.mp4";
  let folder: string;
  if (props.out !== undefined) folder = props.out;
  else if (name !== null)
    folder = path.join(
      "media",
      "automovie",
      name,
      transparent ? "transparent" : "videos",
    );
  // Only a mounted session or a requested name supplies a default folder.
  else return {
    success: false,
    value: null,
    errors: [renderDeliveryFailure("mount", mountFailure)],
  };
  const out: string = path.resolve(props.root, folder);
  const video: string = path.join(out, file);
  const blockedVideo: string = path.join(out, refused);
  const report: string = path.join(out, "render-report.json");
  const reservation: string = path.join(out, ".render-publish");
  let reservationTicket: string | undefined;
  let staging: string | undefined;
  let scratch: string | undefined;
  let phase: string = "reserve";
  let priorFindings: readonly AutoMovieCliRender.IRenderError[] = [];
  let drawWarnings: readonly AutoMovieCliRender.IRenderError[] | undefined;
  async function renderAttempt(): ReturnType<typeof renderVideoImplementation> {
    await fs.mkdir(out, { recursive: true });
    staging = await fs.mkdtemp(path.join(out, ".render-"));
    reservationTicket = await reserveRenderOutput(
      staging,
      reservation,
      out,
    );
    const candidate: string = path.join(staging, file);
    const pendingReport: string = path.join(staging, "render-report.json");
    const attempt: IDeliveryReport = {
      subject: name,
      revision: readProductionRevision(props.root),
      backend: session?.backend ?? "unavailable",
      status: "failed",
      progress,
      ...(checkpoint === undefined ? {} : { checkpoint: checkpoint.receipt }),
      video: null,
      candidate: null,
      args: [],
      frames: [],
      diagnostics: null,
      sound: null,
      delivery: null,
      profile: null,
      source: null,
      ...(transparent
        ? {
            layer: {
              background: "transparent" as const,
              audio: "none" as const,
            },
          }
        : {}),
    };
    async function writeReport(): Promise<void> {
      progress.elapsedMilliseconds = performance.now() - started;
      await writeRenderReportJson(pendingReport, attempt);
    }
    /** Publish a failed attempt while retaining the prior approved film. */
    async function recordFailure(
      failure: IDeliveryReportFailure,
      cause: unknown,
    ): Promise<AutoMovieCliRender.IRenderFailureOutput> {
      priorFindings = failure.findings ?? [];
      phase = "report";
      accepting = false;
      attempt.video = null;
      if (attempt.status !== "blocked") attempt.status = "failed";
      attempt.failure = {
        ...failure,
        ...(failure.findings === undefined ? {} : {
          findings: failure.findings.map(
            (finding: AutoMovieCliRender.IRenderError): AutoMovieCliRender.IRenderError =>
              (finding.kind === "audio" && finding.path !== "$input.audio") ||
              finding.kind === "draw" || finding.kind === "encode" ||
              finding.kind === "cleanup" || finding.kind === "delivery" ||
              finding.kind === "delivery-decode"
                ? { ...finding, value: finding.reason }
                : finding,
          ),
        }),
      };
      const formerRefused: string = path.join(path.dirname(pendingReport), "previous-" + refused);
      const keptFormer: boolean = await move(blockedVideo, formerRefused);
      let installedRefused: boolean = false;
      try {
        if (attempt.status === "blocked" && attempt.source !== null)
          installedRefused = await move(candidate, blockedVideo);
        if (installedRefused) attempt.candidate = refused;
        await writeReport();
        await fs.rename(pendingReport, report);
        return { report, candidate: installedRefused ? blockedVideo : null };
      } catch (reportFailure) {
        if (installedRefused) await fs.rm(blockedVideo, { force: true });
        if (keptFormer) await fs.rename(formerRefused, blockedVideo);
        throw new AggregateError(
          [cause, reportFailure],
          "Render failed and could not publish " + report + ": " + failure.message,
        );
      }
    }
    phase = "mount";
    let recordingRefusal: boolean = false;
    const soundtrack: string | null = transparent
      ? null
      : (intent?.audio?.path ?? null);
    try {
      if (session === undefined) throw mountFailure;
      phase = "draw";
      request("prepare-render");
      const frameRoot: string = path.join(props.root, ".cache", "render");
      await fs.mkdir(frameRoot, { recursive: true });
      scratch = await fs.mkdtemp(path.join(frameRoot, "frames-"));

      // Control frames are staged beside the film and published with it,
      // inside the output folder whose publish lock this attempt holds.
      const controls: IStagedControls | null =
        (props.passes ?? []).length === 0
          ? null
          : {
              staged: path.join(staging, "controls"),
              installed: path.join(out, "controls"),
            };
      if (controls !== null) await fs.mkdir(controls.staged);

      const thresholds: IAutoMovieDeliveryContentAudit.IThresholds =
        intent?.thresholds ?? THRESHOLDS;
      const useStreamPipe: boolean = run === runFfmpeg;
      let streamedReferenceVideo: IStreamedReferenceVideo | undefined;
      let streamedAlphaDigests: string[] | undefined;

      function recordDrawnBeforeEncode(
        args: readonly string[],
        drawn: Pick<
          IAutoMovieDrawnVideoResult,
          "frames" | "diagnostics" | "sound" | "cut" | "controls"
        >,
      ): void {
        attempt.args = args;
        // The soundtrack lives in the frame scratch, which is released, so
        // the report names it by file name beside its digest.
        attempt.sound =
          drawn.sound === undefined
            ? null
            : {
                ...drawn.sound,
                file: path.posix.basename(drawn.sound.file),
              };
        attempt.frames = drawn.frames.map(
          ({
            index,
            seconds,
            hash,
          }: IAutoMovieDrawnVideoResult["frames"][number]): Pick<
            IAutoMovieDrawnVideoResult["frames"][number],
            "index" | "seconds" | "hash"
          > => ({
            index,
            seconds,
            hash,
          }),
        );
        attempt.diagnostics = drawn.diagnostics ?? null;
        if (drawn.cut !== undefined) attempt.cut = drawn.cut;
      }

      const streamEncode:
        | IAutoMovieRenderDrawnVideoProps.IStreamEncoder
        | undefined = useStreamPipe
        ? {
            begin: async (
              args: readonly string[],
              format: IAutoMovieRenderDrawnVideoProps.IStreamFormat,
            ): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => {
              const encoder: IFfmpegPipe = openFfmpegPipe(props.ffmpeg, args);
              const referencePipe: IFfmpegPipe = openFfmpegPipe(
                props.ffmpeg,
                planDeliveryRawPipeDecode(
                  format.width,
                  format.height,
                  [format.frameRate.numerator, format.frameRate.denominator],
                  thresholds,
                  !format.transparent,
                ),
              );
              const alphaDigests: string[] | undefined = format.transparent
                ? []
                : undefined;
              let referenceFailure: IStreamedReferenceVideo | undefined;

              return {
                writeFrame: async (
                  drawnFrame: IAutoMovieRenderDrawnVideoProps.IStreamFrame,
                ): Promise<void> => {
                  const encoderBytes: Uint8Array = format.transparent
                    ? drawnFrame.png!
                    : drawnFrame.rgba;
                  if (alphaDigests !== undefined)
                    alphaDigests.push(hashBytes(encoderBytes));
                  const writeReference: Promise<void> =
                    referenceFailure !== undefined
                      ? Promise.resolve()
                      : referencePipe
                          .write(drawnFrame.rgba)
                          .catch(async (error: unknown): Promise<void> => {
                            referenceFailure = refusedReferenceVideo(error);
                            await referencePipe.abort();
                          });
                  try {
                    await Promise.all([
                      encoder.write(encoderBytes),
                      writeReference,
                    ]);
                  } catch (encodeError) {
                    await referencePipe.abort();
                    throw encodeError;
                  }
                },
                end: async (
                  drawn: Pick<
                    IAutoMovieDrawnVideoResult,
                    "frames" | "diagnostics" | "sound" | "cut" | "controls"
                  >,
                ): Promise<void> => {
                  recordDrawnBeforeEncode(args, drawn);
                  phase = "encode";
                  request("encode");
                  const referenceOutcome: Promise<IStreamedReferenceVideo> =
                    referenceFailure !== undefined
                      ? Promise.resolve(referenceFailure)
                      : referencePipe
                          .finish()
                          .then(
                            (log: string): IStreamedReferenceVideo => ({
                              success: true,
                              value: log,
                            }),
                          )
                          .catch(
                            refusedReferenceVideo,
                          );
                  try {
                    await encoder.finish();
                  } catch (encodeError) {
                    await referencePipe.abort();
                    throw encodeError;
                  }
                  acknowledge("encode");
                  streamedReferenceVideo = await referenceOutcome;
                  streamedAlphaDigests = alphaDigests;
                },
                abort: async (): Promise<void> => {
                  await Promise.all([encoder.abort(), referencePipe.abort()]);
                },
              };
            },
          }
        : undefined;

      // The scratch and staging folders are ready; the draw observes its own
      // operations.
      acknowledge("prepare-render");
      const drawnResult =
        await props.host.render.AutoMovieRenderVideo.renderDrawnVideo({
          session,
          spec: PRODUCTION_RENDER_SPEC,
          frameDir: scratch.split(path.sep).join("/"),
          outputPath: candidate,
          ...(transparent ? { background: "transparent" as const } : {}),
          ...(controls === null
            ? {}
            : {
                controls: {
                  passes: props.passes ?? [],
                  frameDir: controls.staged.split(path.sep).join("/"),
                },
              }),
          audio:
            soundtrack === null ? null : path.resolve(props.root, soundtrack),
          write: (filePath: string, data: Uint8Array): Promise<void> =>
            fs.writeFile(filePath, data),
          read: async (filePath: string): Promise<Uint8Array> =>
            fs.readFile(path.resolve(props.root, filePath)),
          observe,
          frameWritten: ({
            index,
            seconds,
            hash,
          }: IAutoMovieDrawnVideoResult["frames"][number]): void => {
            attempt.frames.push({ index, seconds, hash });
          },
          incompleteAudit: (
            audit: IAutoMovieInspectionDiagnostics.IAudit,
          ): void => {
            attempt.diagnostics = audit;
          },
          ...(streamEncode === undefined ? {} : { streamEncode }),
          encode: async (
            args: readonly string[],
            drawn: Pick<
              IAutoMovieDrawnVideoResult,
              "frames" | "diagnostics" | "sound" | "cut" | "controls"
            >,
          ): Promise<void> => {
            recordDrawnBeforeEncode(args, drawn);
            phase = "encode";
            request("encode");
            await run(props.ffmpeg, args);
            acknowledge("encode");
          },
        });

      drawWarnings = drawnResult.warnings;
      if (!drawnResult.success) {
        recordingRefusal = true;
        const value: AutoMovieCliRender.IRenderFailureOutput = await recordFailure({
          phase,
          message: drawnResult.errors.map((finding: IAutoMovieVideoEncodingError): string => finding.reason).join("\n"),
          findings: drawnResult.errors,
        }, drawnResult.errors);
        return { ...drawnResult, value };
      }
      const result: IAutoMovieDrawnVideoResult = drawnResult.value;
      const auditRate: IAutoMovieDeliveryContentAudit.Ratio = [
        result.frameRate.numerator, result.frameRate.denominator,
      ];
      phase = "audit";
      request("audit");
      const hash: ReturnType<typeof createHash> = createHash("sha256");
      for await (const chunk of createReadStream(candidate)) hash.update(chunk);
      attempt.source = {
        file: path.relative(out, candidate).split(path.sep).join("/"),
        sha256: hash.digest("hex"),
      };
      // The decoded audio meets the targets the mix applied (the production's
      // own or EBU R 128), or the production's own for a supplied soundtrack.
      const loudness:
        | IAutoMovieDeliveryContentAudit.IPropsExpected["loudness"]
        | undefined =
        attempt.sound?.loudness.intent ?? intent?.loudness ?? undefined;
      const expected: IAutoMovieDeliveryContentAudit.IPropsExpected = {
        frameCount: result.frames.length,
        frameRate: auditRate,
        audioRequired: transparent ? false : (intent?.audio?.required ?? false),
        contentRequired: intent !== undefined,
        ...(intent?.allowances === undefined
          ? {}
          : { allowances: intent.allowances }),
        ...(loudness === undefined ? {} : { loudness }),
      };
      const createLoudnessMeter: (channels: 1 | 2) => IAutoMovieLoudnessMeter =
        props.host.render.createAutoMovieLoudnessMeter ??
        AutoMovieEngineSound.createLoudnessMeter;

      async function decodeReference(): Promise<
        Awaited<ReturnType<typeof runDeliveryReferenceDecode>>
      > {
        if (streamedReferenceVideo === undefined)
          return runDeliveryReferenceDecode(
            props.ffmpeg,
            attempt.args,
            expected,
            thresholds,
            run,
          );
      const videoStream: IAutoMovieDeliveryContentAudit.IStream =
          streamedReferenceVideo.success
            ? (await readDeliveryDecode(streamedReferenceVideo.value, expected))
                .video
            : {
                success: false,
                type: "uncovered",
                reason: streamedReferenceVideo.errors.map(({ reason }) => reason).join("\n"),
              };
        const firstInput: number = attempt.args.indexOf("-i");
        const secondInput: number =
          firstInput < 0 ? -1 : attempt.args.indexOf("-i", firstInput + 2);
        const audioInput: string | null =
          secondInput < 0 ? null : (attempt.args[secondInput + 1] ?? null);
        const cutIndex: number = attempt.args.lastIndexOf("-t");
        const cutSeconds: string | null =
          cutIndex < 0 ? null : (attempt.args[cutIndex + 1] ?? null);
        const audioStream: IAutoMovieDeliveryContentAudit.IStream =
          audioInput === null
            ? { success: false, type: "missing" }
            : cutSeconds === null
              ? {
                  success: false,
                  type: "uncovered",
                  reason: "The delivery encoder arguments name no duration",
                }
              : await runDeliverySourceAudioDecode(
                  props.ffmpeg,
                  audioInput,
                  cutSeconds,
                  thresholds.silence,
                  run,
                );
        return { video: videoStream, audio: audioStream };
      }

      // Decode the staged delivery and its drawn/soundtrack reference in
      // parallel: both read immutable inputs before the frame scratch is
      // released.
      const [streams, reference]: [
        Awaited<ReturnType<typeof decodeDelivery>>,
        Awaited<ReturnType<typeof runDeliveryReferenceDecode>>,
      ] = await Promise.all([
        decodeDelivery(
          props.ffmpeg,
          candidate,
          expected,
          thresholds,
          run,
          createLoudnessMeter,
        ),
        decodeReference(),
      ]);
      attempt.delivery = props.host.render.AutoMovieRenderDelivery.auditContent(
        {
          source: attempt.source,
          expected,
          thresholds,
          streams,
          reference,
        },
      );

      // The file must carry the picture and sound profiles its types declare;
      // the encoder muxed a soundtrack exactly when it had a second input.
      // A transparent layer instead holds each drawn PNG frame as one sample.
      attempt.profile = transparent
        ? await auditAlphaSamples(
            streamedAlphaDigests !== undefined
              ? { path: candidate, digests: streamedAlphaDigests }
              : {
                  path: candidate,
                  frames: result.frames.map(
                    ({
                      file: frameFile,
                    }: IAutoMovieDrawnVideoResult["frames"][number]): string =>
                      frameFile,
                  ),
                },
          )
        : await auditDeliveryProfile({
            render: props.host.render,
            path: candidate,
            width: session.subject.width,
            height: session.subject.height,
            frameRate: auditRate,
            audio:
              attempt.args.indexOf("-i", attempt.args.indexOf("-i") + 2) >= 0,
          });

      const failures: string[] = [
        ...listReleaseFindings(
          props.host.render.AutoMovieRenderDelivery,
          attempt.diagnostics,
          attempt.delivery.findings,
          transparent ? ["black"] : [],
        ),
        ...attempt.profile.map(
          (finding: IDeliveryProfileFinding): string =>
            `unsupported-${finding.media}-profile.${finding.field}: expected ${finding.expected}, observed ${finding.observed}`,
        ),
        // A phoneme-driven line whose sound and mouth part by more than the
        // detectability window blocks; unmeasured and inconclusive lines are
        // only reported.
        ...(attempt.sound?.lipSync ?? []).flatMap(
          (entry: IAutoMovieDialogueLipSync): string[] =>
            entry.status === "measured" && entry.verdict === "fail"
              ? [
                  `lip-sync ${entry.line}: the sound is ${entry.lagMilliseconds.toFixed(1)} ms after the mouth, outside -45 to +125 ms`,
                ]
              : [],
        ),
      ];
      acknowledge("audit");
      if (failures.length > 0) {
        attempt.status = "blocked";
        const errors: AutoMovieCliRender.IRenderError[] = [
          ...(streamedReferenceVideo?.success === false ? streamedReferenceVideo.errors : []),
          ...failures.map(
            (reason: string): IAutoMovieVideoEncodingError => renderDeliveryFailure("audit", reason),
          ),
        ];
        recordingRefusal = true;
        const value: AutoMovieCliRender.IRenderFailureOutput = await recordFailure(
          { phase, message: failures.join(" | "), findings: errors },
          errors,
        );
        return { success: false, value, errors, warnings: drawWarnings };
      }

      phase = "publish";
      request("publish");
      attempt.status = "published";
      attempt.video = file;
      await writeReport();
      if (controls !== null)
        await writeControlRecord(controls.staged, {
          film: session.subject.name,
          revision: attempt.revision,
          backend: attempt.backend,
          clock: {
            frameRate: auditRate,
            frameCount: result.frames.length,
            width: session.subject.width,
            height: session.subject.height,
          },
          filmSha256: attempt.source.sha256,
          channels: result.controls ?? [],
        });
      await publishRenderAttempt({
        candidate,
        video,
        pendingReport,
        report,
        previous: path.join(staging, "previous-" + file),
        ...(controls === null
          ? {}
          : {
              controls: {
                candidate: controls.staged,
                installed: controls.installed,
                previous: path.join(staging, "previous-controls"),
              },
            }),
      });
      return {
        ...drawnResult,
        value: {
          video,
          report,
          frames: result.frames.length,
          controls: controls === null ? null : controls.installed,
          backend: session.backend,
        },
      };
    } catch (cause) {
      if (recordingRefusal) throw cause;
      const finding: IAutoMovieVideoEncodingError = renderDeliveryFailure(phase, cause);
      const value: AutoMovieCliRender.IRenderFailureOutput = await recordFailure(
        { phase, message: finding.reason, findings: [finding] },
        cause,
      );
      return { success: false, value, errors: [finding], warnings: drawWarnings };
    }
  }
  let rendered: Awaited<ReturnType<typeof renderVideoImplementation>>;
  try {
    rendered = await renderAttempt();
  } catch (cause: unknown) {
    rendered = {
      success: false,
      value: null,
      errors: [...priorFindings, renderDeliveryFailure(phase, cause)],
      warnings: drawWarnings,
    };
  }

  // Cleanup cannot replace an already published film or its original refusal.
  async function clean(
    resource: string,
    release: () => Promise<void> | undefined,
  ): Promise<IAutoMovieVideoEncodingError | null> {
    try {
      await release();
      return null;
    } catch (cause: unknown) {
      return {
        ...renderDeliveryFailure(resource, cause),
        kind: "cleanup",
        severity: rendered.success ? "warning" : "error",
        expected: "The render releases its temporary resources.",
      };
    }
  }
  const cleaned: (IAutoMovieVideoEncodingError | null)[] = await Promise.all([
    clean("session.close", (): Promise<void> | undefined => session?.close()),
    clean("staging.remove", (): Promise<void> | undefined =>
      staging === undefined ? undefined : fs.rm(staging, { recursive: true })),
    clean("scratch.remove", (): Promise<void> | undefined =>
      scratch === undefined ? undefined : fs.rm(scratch, { recursive: true })),
    clean("candidate.remove", (): Promise<void> | undefined =>
      rendered.success ? fs.rm(blockedVideo, { force: true }) : undefined),
  ]);
  // Keep the reservation until the filesystem effects on this output finish.
  if (reservationTicket !== undefined)
    cleaned.push(await clean("reservation.release", (): Promise<void> =>
      releaseRenderOutput(reservation, reservationTicket)));
  const cleanupFindings: IAutoMovieVideoEncodingError[] = cleaned.filter(
    (finding: IAutoMovieVideoEncodingError | null): finding is IAutoMovieVideoEncodingError =>
      finding !== null,
  );
  if (cleanupFindings.length === 0) return rendered;
  return rendered.success
    ? { ...rendered, warnings: [...(rendered.warnings ?? []), ...cleanupFindings] }
    : { ...rendered, errors: [...rendered.errors, ...cleanupFindings] };
}

/** Keep the rejected delivery phase and its original host failure. */
function renderDeliveryFailure(phase: string, cause: unknown): IAutoMovieVideoEncodingError {
  return {
    domain: "video-encoding",
    kind: "delivery",
    severity: "error",
    path: `delivery.${phase}`,
    value: cause,
    expected: "A completed render and a releasable delivery.",
    reason: cause instanceof Error ? cause.message : String(cause),
    fix: "Address the reported render or delivery failure before retrying.",
  };
}

/** Result of the parallel streaming reference video decode pass. */
type IStreamedReferenceVideo = IAutoMovieResult<
  string,
  IAutoMovieDeliveryDecodeError,
  null
>;

/** Report the reference stream that could not be decoded during encoding. */
function refusedReferenceVideo(cause: unknown): IStreamedReferenceVideo {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "inspection", kind: "delivery-decode", severity: "error",
      path: "reference.video", value: cause,
      expected: "A complete video reference-decode log",
      reason: cause instanceof Error ? cause.message : String(cause),
      fix: "Run the delivery render again with a working reference decoder",
    }],
  };
}

interface IStagedControls {
  readonly staged: string;
  readonly installed: string;
}

/**
 * Move a file when it exists: true when moved, false when there was none.
 */
async function move(from: string, to: string): Promise<boolean> {
  try {
    await fs.rename(from, to);
    return true;
  } catch (error) {
    if (readErrorCode(error) !== "ENOENT") throw error;
    return false;
  }
}

/**
 * Scene and encoded evidence from a single release attempt on the output
 * directory.
 */
interface IDeliveryReport {
  /**
   * The rendered subject's name.
   */
  subject: string | null;

  /**
   * The production's source revision, as `readRevisionImplementation` reads it.
   */
  revision: ReturnType<typeof readProductionRevision>;

  /**
   * The draw session's backend.
   */
  backend: string;

  /**
   * `published` when the film beside the report is this attempt's, `blocked`
   * when an audit refused it, `failed` when a phase threw.
   */
  status: "published" | "blocked" | "failed";

  /** The requests and acknowledgments observed by the host. */
  progress: IRenderProgress;

  /** Verified saved source frames visited during this attempt. */
  checkpoint?: Awaited<ReturnType<typeof openRenderCheckpoint>>["receipt"];

  /**
   * The file this attempt published beside the report; null unless published.
   */
  video: "film.mp4" | "film.mov" | null;

  /**
   * The refused cut an audit blocked, kept beside the report for review and
   * never delivered: its bytes are `source.sha256`. Null unless `status` is
   * `blocked` after the encode.
   */
  candidate: "film.blocked.mp4" | "film.blocked.mov" | null;

  /**
   * Present for a transparent render: its `film.mov` is a layer with straight
   * alpha and writes no audio track, because the film it is composited into
   * keeps the soundtrack.
   */
  layer?: IDeliveryReportLayer;

  /**
   * The FFmpeg arguments of the encode; empty until drawing finished.
   */
  args: readonly string[];

  /**
   * Each drawn frame's index, film second and pixel hash.
   */
  frames: Pick<
    IAutoMovieDrawnVideoResult["frames"][number],
    "index" | "seconds" | "hash"
  >[];

  /**
   * Available scene inspection, including incomplete coverage on draw failure.
   */
  diagnostics: IAutoMovieDrawnVideoResult["diagnostics"] | null;

  /**
   * The soundtrack mixed from the subject's sound list: its digest, each line's
   * PCM digest and the master's measurements.
   */
  sound: IAutoMovieDrawnVideoResult["sound"] | null;

  /**
   * The film's cut, one row per sequence entry with the output frames it is
   * live in; absent when the subject supplied no cut. It describes the
   * `film.mp4` beside this report only when `status` is `published` and
   * `source.sha256` is that file's digest.
   */
  cut?: IAutoMovieDrawnVideoResult["cut"];

  /**
   * The content audit of the decoded file against the drawn frames and the
   * encoded soundtrack; null until the audit ran.
   */
  delivery: IAutoMovieDeliveryContentAudit.IResult | null;

  /**
   * How the encoded file differs from its video and audio profiles; empty when
   * it conforms, null when not checked.
   */
  profile: IDeliveryProfileFinding[] | null;

  /**
   * The staged encoded file and its SHA-256; null until the audit ran.
   */
  source: IAutoMovieDeliveryContentAudit.ISource | null;

  /**
   * The phase that blocked or failed and its message; absent when published.
   */
  failure?: IDeliveryReportFailure;
}

interface IDeliveryReportLayer {
  background: "transparent";
  audio: "none";
}

interface IDeliveryReportFailure {
  phase: string;
  message: string;
  findings?: readonly AutoMovieCliRender.IRenderError[];
}

interface IRenderProgress {
  /**
   * The oldest request still waiting for its acknowledgment, which a stopped
   * attempt was blocked on; the latest request once none waits.
   */
  requested: IAutoMovieRenderDrawActivity.IRequested | null;

  /** The latest acknowledgment. */
  acknowledged: IAutoMovieRenderDrawActivity.IAcknowledged | null;

  /** Total native output frames, once the plan names them. */
  frameCount: number | null;

  /** Milliseconds from the start of the attempt to its report. */
  elapsedMilliseconds: number;
}

/**
 * Delivery encoding uses the drawn subject's own clock and raster.
 */
/**
 * Defaults measure long enough intervals to distinguish them from a transient
 * frame or sample.
 */
const THRESHOLDS: IAutoMovieDeliveryContentAudit.IThresholds = {
  black: {
    minimumDuration: { ticks: 1, timeBase: [1, 5] },
    minimumPictureRatio: 0.98,
    maximumPixelThreshold: 0.1,
  },
  frozen: {
    minimumDuration: { ticks: 1, timeBase: [1, 2] },
    maximumMeanDifference: 0.001,
  },
  silence: {
    minimumDuration: { ticks: 1, timeBase: [1, 2] },
    maximumAmplitude: 0.001,
  },
};

/**
 * Writes a control folder's `record.json`, the file a generation request names
 * and a manifest digests.
 */
async function writeControlRecord(
  folder: string,
  record: IAutoMovieControlRecord,
): Promise<void> {
  await writeRenderReportJson(path.join(folder, "record.json"), record);
}
