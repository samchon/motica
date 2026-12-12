import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureSamplingEven,
  IAutoMovieInspectionViewError,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";
import type {
  AutoMovieRenderDrawSession,
  AutoMovieRenderVideo,
  IAutoMovieRenderDrawnVideoProps,
} from "@automovie/render";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { AutoMovieCliCaptureHost } from "../../capture/AutoMovieCliCaptureHost";
import type { AutoMovieCliRenderTypes } from "../../render/AutoMovieCliRenderTypes";
import type { IFfmpegPipe } from "../ffmpeg/IFfmpegPipe";
import { openFfmpegPipe } from "../ffmpeg/openFfmpegPipe";
import { PRODUCTION_RENDER_SPEC } from "./PRODUCTION_RENDER_SPEC";

/** Stream a bounded review clip to its own file and release the draw host. */
export async function runRenderDraft(
  props: IRunRenderDraftProps,
): Promise<IAutoMovieResult<IRenderDraftOutput, IAutoMovieInspectionViewError | IAutoMovieVideoEncodingError, null>> {
  const { root, env, options, request }: IRunRenderDraftProps = props;
  const sampling: typeof request.sampling = request.sampling;
  if (sampling.kind !== "even" || request.views.length !== 1)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "video-encoding", kind: "preview-range", severity: "error",
        path: "$input.request", value: { sampling: request.sampling, views: request.views },
        expected: "An evenly sampled interval in exactly one inspection view.",
        reason: "Render --draft needs one view and an even interval",
        fix: "Choose one view and an even from, to and rate interval.",
      }],
    };
  const sessionHost: AutoMovieCliCaptureHost = await AutoMovieCliCaptureHost.open({
    root,
    env,
    module: options.module,
    backend: options.backend,
    timeout: options.timeout,
  });
  let stage: string | undefined;
  const retired: IAutoMovieVideoEncodingError[] = [];
  let outcome: Awaited<ReturnType<typeof draft>>;
  try {
    outcome = await draft(sampling);
  } catch (primary: unknown) {
    await dispose();
    if (retired.length !== 0) throw new AggregateError([primary, ...retired.map(({ value }) => value)], "Draft rendering and resource retirement failed", { cause: primary });
    throw primary;
  }
  await dispose();
  if (retired.length === 0) return outcome;
  return outcome.success
    ? { ...outcome, warnings: [...(outcome.warnings ?? []), ...retired.map((finding): IAutoMovieVideoEncodingError => ({ ...finding, severity: "warning" }))] }
    : { ...outcome, errors: [...outcome.errors, ...retired] };

  async function draft(
    interval: IAutoMovieCaptureSamplingEven,
  ): Promise<IAutoMovieResult<IRenderDraftOutput, IAutoMovieInspectionViewError | IAutoMovieVideoEncodingError, null>> {
    const session: AutoMovieRenderDrawSession = await sessionHost.session({
      subject: request.subject,
      props: props.data,
    });
    const folder: string = path.resolve(
      root,
      options.out ?? path.join("media", "automovie", session.subject.name, "previews"),
    );
    await fs.mkdir(folder, { recursive: true });
    const directory: string = await fs.mkdtemp(path.join(folder, ".draft-"));
    stage = directory;
    const filename: string = "draft.mp4";
    const outputPath: string = path.join(directory, filename);
    const { from, to, rate }: IAutoMovieCaptureSamplingEven = interval;
    const inspection: typeof request.inspection = request.inspection;
    const rendered: Awaited<ReturnType<typeof props.render>> = await props.render({
      ...options.draft,
      session,
      spec: PRODUCTION_RENDER_SPEC,
      from,
      to: to ?? session.subject.durationSeconds,
      fps: rate,
      view: request.views[0]!,
      request: {
        ...inspection,
        marks: [
          ...inspection.marks,
          ...(inspection.grid === null ? [] : ["grid", "grid/axis", "grid/origin"]),
          ...(inspection.trail.length === 0 ? [] : ["trail", "trail/now"]),
        ],
      },
      outputPath,
      streamEncode: {
        begin: async (
          args: readonly string[],
        ): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => {
          const encoder: IFfmpegPipe = openFfmpegPipe(props.ffmpeg, args);
          return {
            writeFrame: ({ rgba }: IAutoMovieRenderDrawnVideoProps.IStreamFrame): Promise<void> =>
              encoder.write(rgba),
            end: async (): Promise<void> => {
              await encoder.finish();
            },
            abort: (): Promise<void> => encoder.abort(),
          };
        },
      },
    });
    if (!rendered.success) return rendered;
    const output: string = path.join(folder, filename);
    await fs.rename(outputPath, output);
    return { ...rendered, value: { output, frames: rendered.value.frames.length, backend: session.backend } };
  }
  async function retire(path: string, release: () => Promise<void>): Promise<void> {
    try {
      await release();
    } catch (cause: unknown) {
      retired.push({
        domain: "video-encoding", kind: "cleanup", severity: "error", path, value: cause,
        expected: "Release the draft's temporary resource.",
        reason: cause instanceof Error ? cause.message : String(cause),
        fix: "Clear the reported temporary resource before retrying.",
      });
    }
  }
  async function dispose(): Promise<void> {
    if (stage !== undefined) {
      const target: string = stage;
      await retire("$input.stage", (): Promise<void> => fs.rm(target, { recursive: true, force: true }));
    }
    await retire("$input.sessionHost.close", (): Promise<void> => sessionHost.close());
  }
}

interface IRenderDraftOutput {
  output: string;
  frames: number;
  backend: string;
}

interface IRunRenderDraftProps {
  root: string;
  env: AutoMovieCliRenderTypes.RenderProps["env"];
  options: AutoMovieCliRenderTypes.Options & {
    draft: AutoMovieCliRenderTypes.IDraftRequest;
  };
  request: IAutoMovieCapturePlanRequest;
  data: unknown;
  ffmpeg: string;
  render: typeof AutoMovieRenderVideo.renderPreview;
}
