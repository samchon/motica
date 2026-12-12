import type {
  IAutoMovieCapturePlanRequest,
  IAutoMovieCaptureRequestSource,
} from "@automovie/interface";
import type { AutoMovieRenderVideo } from "@automovie/render";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { AutoMovieCliCaptureHost } from "../../capture/AutoMovieCliCaptureHost";
import type { IAutoMovieCliCaptureSessionInput } from "../../capture/IAutoMovieCliCaptureSessionInput";
import type { AutoMovieCliRender } from "../../render/AutoMovieCliRender";
import type { AutoMovieCliRenderTypes } from "../../render/AutoMovieCliRenderTypes";
import type { FfmpegStaticPath } from "../ffmpeg/FfmpegStaticPath";
import { resolveFfmpeg } from "../ffmpeg/resolveFfmpeg";
import { hashText } from "../file/hashText";
import { parseJsonFile } from "../file/parseJsonFile";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";
import { readProductionSdkIdentity } from "../production/imports/readProductionSdkIdentity";
import { describeCliFinding } from "../text/describeCliFinding";
import { formatCount } from "../text/formatCount";
import { assertRenderBackgroundPasses } from "./assertRenderBackgroundPasses";
import { assertRenderRequestKeys } from "./assertRenderRequestKeys";
import { createRenderProgressObserver } from "./createRenderProgressObserver";
import { readRenderOptions } from "./readRenderOptions";
import { renderVideoImplementation } from "./renderVideoImplementation";
import { runRenderDraft } from "./runRenderDraft";

/** Run the requested production render with its configured host. */
export async function runRenderCommand(
  props: AutoMovieCliRenderTypes.RenderProps,
): Promise<number> {
  const { root }: AutoMovieCliRenderTypes.RenderProps = props;
  const render: IProductionRender = loadProductionDependency<IProductionRender>(
    root,
    "@automovie/render",
  );
  const options: AutoMovieCliRenderTypes.Options = readRenderOptions(
    render.AutoMovieRenderCapture.readArguments(props.args),
  );

  if (options.draft === undefined) assertRenderRequestKeys(options.request.keys());
  else {
    const keys: ReadonlySet<string> = new Set([
      "subject",
      "from",
      "to",
      "rate",
      "views",
      ...render.AutoMovieRenderInspectionKeys,
    ]);
    for (const key of options.request.keys())
      if (!keys.has(key)) throw new Error(`Render --draft does not take --${key}`);
  }
  const request: IAutoMovieCapturePlanRequest =
    render.AutoMovieRenderCapture.parsePlanRequest(options.request);
  const passes: readonly string[] = options.request.has("passes") ? request.passes : [];
  assertRenderBackgroundPasses(options.background, passes);
  const data: unknown =
    options.props === null
      ? null
      : parseJsonFile(
          await fs.readFile(path.resolve(root, options.props), "utf8"),
          options.props,
        );
  const ffmpeg: string = resolveFfmpeg({
    env: props.env,
    load: (id: "ffmpeg-static"): FfmpegStaticPath =>
      loadProductionDependency<FfmpegStaticPath>(root, id),
  });
  if (options.draft !== undefined) {
    const draft: Awaited<ReturnType<typeof runRenderDraft>> = await runRenderDraft({
      root,
      env: props.env,
      options: { ...options, draft: options.draft },
      request,
      data,
      ffmpeg,
      render: render.AutoMovieRenderVideo.renderPreview,
    });
    for (const warning of draft.warnings ?? [])
      process.stderr.write(`${describeCliFinding(warning)}\n`);
    if (!draft.success) {
      for (const error of draft.errors)
        process.stderr.write(`${describeCliFinding(error)}\n`);
      return 1;
    }
    process.stdout.write(
      `render draft: ${formatCount(draft.value.frames, "frame")} into ${draft.value.output}\nbackend ${draft.value.backend}\n`,
    );
    return 0;
  }
  const checkpoint: AutoMovieCliRender.ICheckpoint | undefined =
    options.checkpoint === null
      ? undefined
      : {
          ...options.checkpoint,
          rendererIdentity: hashText(
            JSON.stringify([
              options.module,
              options.backend,
              props.env.CHROME_PATH ?? null,
              await readProductionSdkIdentity(root, "process"),
            ]),
          ),
        };

  // Open the host within the attempt so build and launch failures can leave a
  // report when the output folder is known.
  const owner: IProductionRenderOwner = {};
  // Live progress goes to stderr, apart from the machine-readable report the
  // attempt writes.
  const observe: ReturnType<typeof createRenderProgressObserver> =
    createRenderProgressObserver(
      (text: string): void => {
        process.stderr.write(text);
      },
      (): number => performance.now(),
    );
  try {
    const written: Awaited<ReturnType<typeof renderVideoImplementation>> =
      await renderVideoImplementation({
        host: {
          render,
          async session(
            sessionProps: IAutoMovieCliCaptureSessionInput,
          ): Promise<AutoMovieCliRender.IRenderVideoSession> {
            owner.opening ??= AutoMovieCliCaptureHost.open({
              root,
              module: options.module,
              backend: options.backend,
              timeout: options.timeout,
              env: props.env,
            }).then((host: AutoMovieCliCaptureHost): AutoMovieCliCaptureHost => {
              owner.host = host;
              return host;
            });
            const host: AutoMovieCliCaptureHost = await owner.opening;
            return host.session(sessionProps);
          },
        },
        root,
        subject: request.subject,
        props: data,
        ...(options.out === null ? {} : { out: options.out }),
        ffmpeg,
        passes,
        background: options.background,
        ...(checkpoint === undefined ? {} : { checkpoint }),
        observe,
      });
    for (const warning of written.warnings ?? [])
      process.stderr.write(`${describeCliFinding(warning)}\n`);
    if (!written.success) {
      for (const error of written.errors)
        process.stderr.write(`${describeCliFinding(error)}\n`);
      if (written.value !== null) process.stderr.write(`${written.value.report}\n`);
      return 1;
    }
    const result: (typeof written)["value"] = written.value;
    process.stdout.write(
      `render: ${formatCount(result.frames, "frame")} into ${result.video}\nbackend ${result.backend}\n${result.report}\n` +
        (result.controls === null
          ? ""
          : `controls ${passes.join(",")} in ${result.controls}\n`),
    );
    return 0;
  } finally {
    await owner.host?.close();
  }
}

interface IProductionRender extends AutoMovieCliRender.IRenderVideoRenderer {
  readonly AutoMovieRenderCapture: IProductionRenderCapture;
  readonly AutoMovieRenderInspectionKeys: readonly string[];
  readonly AutoMovieRenderVideo: AutoMovieCliRender.IRenderVideoDraw &
    Pick<typeof AutoMovieRenderVideo, "renderPreview">;
}

interface IProductionRenderCapture {
  readArguments(argv: readonly string[]): Map<string, string>;
  parsePlanRequest(
    source: IAutoMovieCaptureRequestSource,
  ): IAutoMovieCapturePlanRequest;
}

interface IProductionRenderOwner {
  opening?: Promise<AutoMovieCliCaptureHost>;
  host?: AutoMovieCliCaptureHost;
}
