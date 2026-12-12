import type {
  IAutoMovieCaptureCellRecord,
  IAutoMovieCapturePlanRequest,
} from "@automovie/interface";
import {
  AutoMovieRenderCapture,
  AutoMovieRenderDelivery,
  AutoMovieRenderMp4SrgbColour,
  AutoMovieRenderVideo,
} from "@automovie/render";
import {
  AutoMovieCliCaptureHost,
  AutoMovieCliFfmpeg,
  AutoMovieCliProduction,
  AutoMovieCliRender,
  type IAutoMovieCliCaptureSessionInput,
} from "automovie";
import path from "node:path";

import { listMotionCaptureCases } from "./cases/listMotionCaptureCases";
import type { IMotionCaptureCase } from "./internal/IMotionCaptureCase";
import type { IMotionCaptureProps } from "./internal/IMotionCaptureProps";
import { buildMotionCaptureCases } from "./internal/buildMotionCaptureCases";
import { planMotionCaptureProps } from "./internal/planMotionCaptureProps";

/*
 * Draw motion cases through the shared capture host and report their verdicts.
 *
 * `pnpm --dir packages/motions node:capture -- --case <name>[,<name>??` builds
 * each named case of `prepareMotionCaptureCases` (`--list` prints them) and captures
 * it with `automovie capture`'s host: the page built from `subjects` draws the
 * case's instants (`at`) through its views into
 * `packages/motions/media/capture/<case>/`, as stills, contact sheets and
 * `record.json`. The record's section holds the case's instants with their
 * labels, its performers, its verdicts and its metrics. The process exits
 * non-zero when any verdict fails or any cell is not drawn.
 *
 * Options of the harness: `--only <regex>` keeps the cases whose name matches,
 * a factory that reads the filter building no other; `--views a,b` picks among
 * `front`, `side`, `top` and `threeQuarter`, or gives view texts of the shared
 * grammar; `--verdicts` prints the verdicts without drawing; `--video` also
 * renders each case's whole clock through the same page into
 * `media/video/<case>/film.mp4` with FFmpeg from `FFMPEG_PATH` or
 * `ffmpeg-static`; `--backend software` draws with SwiftShader on the CPU
 * instead of the GPU.
 * Every other option is a key of the capture request grammar, such as
 * `--marks`, `--label`, `--passes`, `--round` or `--compare`; `subject` and
 * `at` are the case's. Without `--marks`, every mark of the case is drawn.
 */
export async function motionCapture(): Promise<void> {
  const options: Map<string, string> = AutoMovieRenderCapture.readArguments(
    process.argv
      .slice(2)
      .filter((argument: string): boolean => argument !== "--"),
  );
  function take(key: string): string | null {
    const value: string | undefined = options.get(key);
    options.delete(key);
    return value ?? null;
  }
  if (take("list") !== null) {
    for (const name of listMotionCaptureCases()) console.log(name);
    return;
  }
  const names: string[] = (take("case") ?? "")
    .split(",")
    .filter((name: string): boolean => name !== "");
  if (names.length === 0)
    throw new Error("Name cases with --case a,b or list them with --list");
  for (const key of ["subject", "at"])
    if (options.has(key))
      throw new Error(`--${key} is the case's own; omit it`);
  const only: RegExp | null = ((text: string | null): RegExp | null =>
    text === null ? null : new RegExp(text))(take("only"));
  const verdicts: boolean = take("verdicts") !== null;
  const video: boolean = take("video") !== null;
  const backend: string = take("backend") ?? "gpu";
  if (backend !== "gpu" && backend !== "software")
    throw new Error(`--backend "${backend}" is not gpu or software`);
  const views: string = (take("views") ?? Object.keys(VIEWS).join(","))
    .split(",")
    .map((view: string): string => VIEWS[view.trim()] ?? view.trim())
    .join(";");

  // Names are checked now, so a bad name costs no browser; each case is built as the loop reaches it and dropped after.
  const cases: Iterable<IMotionCaptureCase> = buildMotionCaptureCases(
    names,
    only,
  );

  let failed: number = 0;
  if (verdicts) {
    for (const [capture, built] of timed(cases))
      failed += report(capture, built);
    if (failed !== 0) process.exitCode = 1;
    return;
  }
  // FFmpeg is found before the page is built, so a missing encoder costs no drawing.
  const ffmpeg: string | null = video
    ? AutoMovieCliFfmpeg.resolve({
        env: process.env,
        load: (id: "ffmpeg-static"): string | null =>
          AutoMovieCliProduction.loadModule<string | null>(ROOT, id),
      })
    : null;
  const host: AutoMovieCliCaptureHost = await AutoMovieCliCaptureHost.open({
    root: ROOT,
    module: MODULE,
    backend,
    env: process.env,
  });
  // The video renderer reads the delivery rules and colour profile the capture
  // host's render surface omits, so it draws through the capture host's
  // sessions with the render package's own video, delivery and profile owners,
  // as `automovie render` does.
  const videoHost: AutoMovieCliRender.IRenderVideoInputHost = {
    render: {
      AutoMovieRenderVideo,
      AutoMovieRenderDelivery,
      AutoMovieRenderMp4SrgbColour,
    },
    session(
      input: IAutoMovieCliCaptureSessionInput,
    ): Promise<AutoMovieCliRender.IRenderVideoSession> {
      return host.session(input);
    },
  };

  // Process boundary: the capture host is closed whether the captures complete or fail.
  try {
    for (const [capture, built] of timed(cases)) {
      failed += report(capture, built);
      if (capture.times.length === 0) continue;
      const drawing: number = performance.now();
      try {
        const props: IMotionCaptureProps = planMotionCaptureProps(
          capture,
          RASTER,
        );
        const marked: boolean = (props.marks?.length ?? 0) !== 0;

        const request: IAutoMovieCapturePlanRequest =
          AutoMovieRenderCapture.parsePlanRequest(
            new Map<string, string>([
              ...options,
              ["subject", capture.name],
              [
                "at",
                props.instants
                  .map(
                    (instant: IMotionCaptureRequestInstant): number =>
                      instant.time,
                  )
                  .join(","),
              ],
              ["views", views],
              ...(options.has("marks") || !marked
                ? []
                : [["marks", "case"] as [string, string]]),
            ]),
          );

        const captured: Awaited<ReturnType<typeof host.capture>> = await host.capture({
          request,
          props,
          out: path.join(ROOT, "media", "capture", capture.name),
          section: {
            case: capture.name,
            times: capture.times,
            performers: capture.performers.map(
              (p: IMotionCaptureCase.IPerformer): string =>
                `${p.id}:${p.body.skeleton.id}`,
            ),
            verdicts: capture.verdicts ?? [],
            metrics: capture.metrics ?? {},
          },
        });
        for (const warning of captured.warnings ?? [])
          console.warn(`${capture.name}: capture warning`, warning);
        if (!captured.success) {
          ++failed;
          console.error(`${capture.name}: capture failed`, captured.errors);
        }
        const record: typeof captured.value = captured.value;
        if (record === null) continue;
        const undrawn: IAutoMovieCaptureCellRecord[] = record.rows.filter(
          (row: IAutoMovieCaptureCellRecord): boolean => !row.success,
        );
        console.log(
          `${capture.name}: ${record.rows.length - undrawn.length} of ${record.rows.length} cells drawn in ${seconds(drawing)} s to ${path.join(ROOT, "media", "capture", capture.name)}`,
        );
        for (const row of undrawn)
          if (!row.success)
            console.log(`  not drawn ${row.name}: ${row.cause}`);
        failed += undrawn.length;

        // The case's whole clock as a video, drawn by the same page.
        if (ffmpeg !== null) {
          const written: Awaited<
            ReturnType<typeof AutoMovieCliRender.renderVideo>
          > = await AutoMovieCliRender.renderVideo({
            host: videoHost,
            root: ROOT,
            subject: capture.name,
            props,
            out: path.join(ROOT, "media", "video", capture.name),
            ffmpeg,
          });
          for (const warning of written.warnings ?? [])
            console.warn("  video warning", warning);
          if (written.success) {
            const { video, frames } = written.value;
            console.log(`  video ${video}: ${frames} frames`);
          } else {
            ++failed;
            console.error("  video failed", written.errors);
            if (written.value?.report !== undefined)
              console.error("  video report", written.value.report);
          }
        }
      } catch (error: unknown) {
        console.log(
          `${capture.name}: capture failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        ++failed;
      }
    }
  } finally {
    await host.close();
  }
  if (failed !== 0) process.exitCode = 1;
}

/*
 * The motions package, whose `media/capture/<case>/` holds each case's capture.
 */
const ROOT: string = path.join(__dirname, "..", "..");

/*
 * The subject module the draw page is built from.
 */
const MODULE: string = "src/executable/subjects.ts";
/*
 * The harness's default views by its own names, as view texts of the shared
 * grammar: orthographic, fitted to everything a case draws over all its
 * instants, so lengths read true to scale and every cell of a view shares one
 * camera.
 */
const VIEWS: Readonly<Record<string, string>> = {
  front: "front@ortho",
  side: "right@ortho",
  top: "top@ortho",
  threeQuarter: "three-quarter@ortho",
};

/*
 * The record of `IRASTER`'s site.
 */
type IRASTER = { width: number; height: number };
/*
 * Pixels on each side of every still: square, so the four views share one cell
 * shape.
 */
const RASTER: IRASTER = { width: 720, height: 720 };

/*
 * The record of `IMotionCaptureRequestInstant`'s site.
 */
type IMotionCaptureRequestInstant = { time: number };

/*
 * Each case with the seconds its build took. The cases are built as the
 * iteration reaches them, so the time to take the next one is its build.
 */
function* timed(
  cases: Iterable<IMotionCaptureCase>,
): Generator<[IMotionCaptureCase, string]> {
  const iterator: Iterator<IMotionCaptureCase> = cases[Symbol.iterator]();
  for (;;) {
    const start: number = performance.now();
    const next: IteratorResult<IMotionCaptureCase> = iterator.next();
    if (next.done === true) return;
    yield [next.value, seconds(start)];
  }
}

/*
 * Seconds since a `performance.now()` reading, to the millisecond.
 */
function seconds(start: number): string {
  return ((performance.now() - start) / 1000).toFixed(3);
}

/*
 * Print one case's build cost and verdicts; returns the number that failed.
 * The cost line is how a capture batch measures the harness: build seconds
 * and the heap held once the case is built.
 */
function report(capture: IMotionCaptureCase, built: string): number {
  const verdicts: IMotionCaptureCase.IVerdict[] = capture.verdicts ?? [];
  console.log(
    `${capture.name}: ${capture.times.length} instants, built in ${built} s, heap ${(process.memoryUsage().heapUsed / 2 ** 20).toFixed(0)} MiB`,
  );
  for (const v of verdicts)
    console.log(`  ${v.passed ? "pass" : "FAIL"} ${v.name}: ${v.detail}`);
  let errors: number = 0;
  for (const diagnostic of capture.diagnostics ?? []) {
    if (diagnostic.severity === "error") ++errors;
    console.log(`  ${diagnostic.severity === "error" ? "FAIL" : "warning"}`, diagnostic);
  }
  return errors + verdicts.filter((v: IMotionCaptureCase.IVerdict): boolean => !v.passed).length;
}

void motionCapture().catch((error: unknown): void => {
  console.error(error);
  process.exitCode = 1;
});
