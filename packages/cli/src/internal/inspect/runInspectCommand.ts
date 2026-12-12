import type { IAutoMovieCapturePlanRequest } from "@automovie/interface";
import type * as Render from "@automovie/render";

import type { AutoMovieCliInspectTypes } from "../../inspect/AutoMovieCliInspectTypes";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";
import { formatInspectorUrl } from "./formatInspectorUrl";
import { planInspectCaptureCommand } from "./planInspectCaptureCommand";
import { readInspectHostOptions } from "./readInspectHostOptions";
import { readInspectProps } from "./readInspectProps";
import { serveInspectorPage } from "./serveInspectorPage";

/** Serve an inspector session until the process is interrupted. */
export async function runInspectCommand(
  props: AutoMovieCliInspectTypes.InspectProps, inspectDirectory: string): Promise<number> {
  const { root }: AutoMovieCliInspectTypes.InspectProps = props;
  const render: typeof Render = loadProductionDependency<typeof Render>(
    root,
    "@automovie/render",
  );
  const options: AutoMovieCliInspectTypes.HostOptions = readInspectHostOptions(
    render.AutoMovieRenderCapture.readArguments(props.args),
  );
  const request: IAutoMovieCapturePlanRequest =
    render.AutoMovieRenderCapture.parsePlanRequest(options.request);

  // The module's props, read before anything is served.
  const data: unknown = readInspectProps(root, options.props);

  const page: AutoMovieCliInspectTypes.ServedPage = await serveInspectorPage({
    root,
    module: options.module,
    vite: loadProductionDependency(root, "vite"),
    port: options.port,
    props: data,
    captureCommand: planInspectCaptureCommand({
      inspectDirectory,
      module: options.module,
      props: options.props,
    }),
  });
  process.stdout.write(
    `inspect ${options.module}: ${formatInspectorUrl(page.url, render.AutoMovieRenderCapture.formatPlanRequest(request))}\nPress Ctrl+C to stop.\n`,
  );

  // Serve until interrupted.
  await new Promise<undefined>((resolve: (value: undefined) => void): void => {
    function stop(): void {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      resolve(undefined);
    }
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
  });
  await page.close();
  return 0;
}
