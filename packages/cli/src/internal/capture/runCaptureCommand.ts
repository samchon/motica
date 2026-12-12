import type {
  IAutoMovieCaptureCellRecord,
  IAutoMovieCaptureCompleteRecord,
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureStorage,
  IAutoMovieCaptureVideoSource,
} from "@automovie/interface";
import type * as Render from "@automovie/render";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { AutoMovieCliCaptureHost } from "../../capture/AutoMovieCliCaptureHost";
import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";
import type { FfmpegStaticPath } from "../ffmpeg/FfmpegStaticPath";
import { resolveFfmpeg } from "../ffmpeg/resolveFfmpeg";
import { runFfmpeg } from "../ffmpeg/runFfmpeg";
import { hashFile } from "../file/hashFile";
import { parseJsonFile } from "../file/parseJsonFile";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";
import { readProductionRevision } from "../production/readProductionRevision";
import { describeCliFinding } from "../text/describeCliFinding";
import type { IWorldRootSeal } from "./IWorldRootSeal";
import type { IWorldRootSealWritten } from "./IWorldRootSealWritten";
import { assertDeclaredCaptureRecord } from "./assertDeclaredCaptureRecord";
import { beginCaptureStage } from "./beginCaptureStage";
import { captureRecordPath } from "./captureRecordPath";
import { createCaptureTimingObserver } from "./createCaptureTimingObserver";
import { describeCaptureRecord } from "./describeCaptureRecord";
import { digestCaptureSource } from "./digestCaptureSource";
import { printCaptureRetainedFrames } from "./printCaptureRetainedFrames";
import { readCaptureHostOptions } from "./readCaptureHostOptions";
import { readCaptureRetainedFrames } from "./readCaptureRetainedFrames";
import { readCaptureVideoProbe } from "./readCaptureVideoProbe";
import { readVideoPresentation } from "./readVideoPresentation";
import { resolveCaptureFolder } from "./resolveCaptureFolder";
import { sealWorldRoot } from "./sealWorldRoot";

/** Dispatch a capture request using the production host. */
export async function runCaptureCommand(
  props: AutoMovieCliCaptureTypes.Props,
): Promise<number> {
  const { root }: AutoMovieCliCaptureTypes.Props = props;
  const write: (text: string) => void =
    props.write ??
    ((text: string): void => {
      process.stdout.write(text);
    });
  const observe: AutoMovieCliCaptureHost.Observer | undefined =
    props.env.AUTOMOVIE_CAPTURE_TIMING === "1"
      ? createCaptureTimingObserver(
          (text: string): void => {
            process.stderr.write(text);
          },
          (): number => performance.now(),
        )
      : undefined;
  const render: typeof Render = loadProductionDependency<
    typeof Render
  >(root, "@automovie/render");
  const options: ReturnType<typeof readCaptureHostOptions> =
    readCaptureHostOptions(
      render.AutoMovieRenderCapture.readArguments(props.args),
    );
  // Both read modes answer from retained bytes or arithmetic, so neither
  // opens a browser, a decoder or the capture folder.
  if (options.retained !== null)
    return printCaptureRetainedFrames(
      write,
      await readCaptureRetainedFrames({
        ...options.retained,
        root,
        render,
      }),
    );
  if (options.review !== null) {
    write(
      JSON.stringify(
        render.AutoMovieRenderCapture.planReviewFrames(options.review),
      ) + "\n",
    );
    return 0;
  }
  const request: IAutoMovieCapturePlanRequest =
    render.AutoMovieRenderCapture.parsePlanRequest(options.request);

  function admitFolder(folder: string): void {
    if (props.expectedRecord !== undefined)
      assertDeclaredCaptureRecord(
        props.expectedRecord,
        captureRecordPath(folder, request.round),
      );
  }
  if (options.out !== null && props.expectedRecord !== undefined)
    admitFolder(path.resolve(root, options.out));

  let recordText: string | undefined;
  // A world-root seal digests the record text, so it keeps that text too.
  const storage: IAutoMovieCaptureStorage =
    props.recorded === undefined && options.worldRoot === null
      ? fs
      : {
          ...fs,
          writeFile: async (
            file: string,
            data: Parameters<IAutoMovieCaptureStorage["writeFile"]>[1],
          ): Promise<void> => {
            await fs.writeFile(file, data);
            if (
              typeof data === "string" &&
              path.basename(file) === "record.json"
            )
              recordText = data;
          },
        };

  let record: IAutoMovieCaptureCompleteRecord;
  let backend: string;
  let folder: string;
  let sealed: IWorldRootSealWritten | undefined;
  let drawn: (() => void) | undefined;
  let reused: number = 0;
  let comparisonRefused: boolean = false;
  const module: string | null = options.module;
  if (options.file !== null) {
    // A video file: probe it, then capture its own frames.
    const file: string = path.resolve(root, options.file);
    const name: string = request.subject ?? path.parse(file).name;
    folder = resolveCaptureFolder(root, options.out, name);
    if (options.out === null) admitFolder(folder);
    const ffmpeg: string = resolveFfmpeg({
      env: props.env,
      load: (id: "ffmpeg-static"): FfmpegStaticPath =>
        loadProductionDependency<FfmpegStaticPath>(root, id),
    });
    const fileSha256: string = await hashFile(file);
    const probe: ReturnType<typeof readCaptureVideoProbe> =
      readCaptureVideoProbe(
        await runFfmpeg(ffmpeg, [
          "-hide_banner",
          "-threads",
          "1",
          "-i",
          file,
          "-map",
          "0:v:0",
          "-vf",
          "showinfo=checksum=0",
          "-frames:v",
          "1",
          "-f",
          "null",
          "-",
        ]),
      );
    const captured: Awaited<ReturnType<typeof render.AutoMovieRenderCapture.runVideo>> =
      await render.AutoMovieRenderCapture.runVideo({
      file,
      subject: { name, ...probe },
      streamIndex: probe.streamIndex,
      request,
      storage,
      root: folder,
      run: async (args: readonly string[]): Promise<void> => {
        await runFfmpeg(ffmpeg, args);
      },
      extract: async (
        args: readonly string[],
        frames: readonly number[],
      ): Promise<IAutoMovieCaptureVideoSource.IPresentation> => {
        const log: string = await runFfmpeg(ffmpeg, args);
        if ((await hashFile(file)) !== fileSha256)
          throw new Error(
            `Video ${file} changed during capture. Run the capture again.`,
          );
        return readVideoPresentation(
          log,
          probe.streamIndex,
          fileSha256,
          frames,
        );
      },
      revision: readProductionRevision(root),
    });
    for (const warning of captured.warnings ?? [])
      process.stderr.write(`${describeCliFinding(warning)}\n`);
    if (!captured.success) {
      for (const error of captured.errors)
        process.stderr.write(`${describeCliFinding(error)}\n`);
      comparisonRefused = true;
    }
    if (captured.value === null) return 1;
    record = captured.value;
    backend = `ffmpeg ${ffmpeg}`;
  } else if (module !== null) {
    // A drawn subject, through the draw page in headless Chromium.
    drawn = beginCaptureStage(observe, "capture-command");
    const host: AutoMovieCliCaptureHost = await AutoMovieCliCaptureHost.open({
      root,
      module,
      backend: options.backend,
      timeout: options.timeout,
      env: props.env,
      ...(observe === undefined ? {} : { observe }),
    });
    const seal: IWorldRootSeal | null =
      options.worldRoot === null
        ? null
        : await sealWorldRoot(
            root,
            [module, ...(options.props === null ? [] : [options.props])],
            options.worldRoot,
          );
    try {
      // Every drawn capture journals its stills, so one interrupted without
      // --resume can still be resumed; only a provable source journals.
      const digested: (() => void) | undefined = beginCaptureStage(
        observe,
        "source-digest",
      );
      const source: string | null = await digestCaptureSource({
        root,
        module,
        props: options.props,
        backend: host.backend,
      });
      digested?.();
      if (options.resume && source === null)
        throw new Error(
          "Capture --resume needs the production in a git checkout, which proves the source each still was drawn from",
        );
      const captured: Awaited<ReturnType<typeof host.capture>> = await host.capture({
        request,
        ...(source === null
          ? {}
          : {
              resume: {
                source,
                reuse: options.resume,
                reused: (): void => {
                  reused++;
                },
              },
            }),
        props:
          options.props === null
            ? null
            : parseJsonFile(
                await fs.readFile(path.resolve(root, options.props), "utf8"),
                options.props,
              ),
        ...(options.out === null ? { admitFolder } : { out: options.out }),
        storage,
        // The record stores the section as an open JSON object.
        ...(seal === null
          ? {}
          : { section: { worldRoot: seal.section.worldRoot } }),
      });
      for (const warning of captured.warnings ?? [])
        process.stderr.write(`${describeCliFinding(warning)}\n`);
      if (!captured.success) {
        for (const error of captured.errors)
          process.stderr.write(`${describeCliFinding(error)}\n`);
        comparisonRefused = true;
      }
      if (captured.value === null) return 1;
      record = captured.value;
    } finally {
      await host.close();
    }
    backend = host.backend;
    folder = resolveCaptureFolder(root, options.out, record.subject.name);
    if (seal !== null) {
      if (recordText === undefined)
        throw new Error("The capture completed without writing its record.");
      sealed = await seal.finish(
        captureRecordPath(folder, request.round),
        recordText,
      );
    }
  } else
    throw new Error(
      "Capture needs --module <subject module> to draw a subject, or --file <video> to capture a video file",
    );

  // What was written, and what was not drawn.
  const lines: string[] = describeCaptureRecord({
    record,
    folder,
    backend,
    resumed: options.resume ? reused : null,
    sealed: sealed ?? null,
  });
  if (props.recorded !== undefined) {
    if (recordText === undefined)
      throw new Error("The capture completed without writing its record.");
    props.recorded(captureRecordPath(folder, request.round), recordText);
  }
  const output: string = `${lines.join("\n")}\n`;
  drawn?.();
  write(output);
  return !comparisonRefused && record.rows.every(
    (row: IAutoMovieCaptureCellRecord): boolean => row.success,
  )
    ? 0
    : 1;
}
