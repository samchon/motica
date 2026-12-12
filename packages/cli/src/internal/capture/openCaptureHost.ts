import type * as Playwright from "playwright-core";

import type { AutoMovieCliCaptureHost } from "../../capture/AutoMovieCliCaptureHost";
import type { IAutoMovieCliChromium } from "../../capture/IAutoMovieCliChromium";
import type { AutoMovieCliPage } from "../../page/AutoMovieCliPage";
import { readPageTimeout } from "../page/readPageTimeout";
import { serveProductionDrawPage } from "../page/serveProductionDrawPage";
import { loadProductionDependency } from "../production/imports/loadProductionDependency";
import type { IOpenedCaptureHost } from "./IOpenedCaptureHost";
import { beginCaptureStage } from "./beginCaptureStage";
import { launchCaptureChromium } from "./launchCaptureChromium";

/** Acquire the production draw page and browser for a capture host. */
export async function openCaptureHost(
  props: AutoMovieCliCaptureHost.OpenProps,
): Promise<IOpenedCaptureHost> {
  const { observe }: AutoMovieCliCaptureHost.OpenProps = props;
  const timeout: number = readPageTimeout(props.timeout, "Capture");

  const render: AutoMovieCliCaptureHost.IRender =
    loadProductionDependency<AutoMovieCliCaptureHost.IRender>(
      props.root,
      "@automovie/render",
    );
  const chromium: IAutoMovieCliChromium = loadProductionDependency<
    typeof Playwright
  >(props.root, "playwright-core").chromium;

  const page: AutoMovieCliPage.IServeDrawPageHandle = await serveProductionDrawPage({
    root: props.root,
    module: props.module,
    vite: loadProductionDependency(props.root, "vite"),
    ...(observe === undefined
      ? {}
      : { begin: beginCaptureStage.bind(undefined, observe) }),
  });
  try {
    const launchedChromium: (() => void) | undefined = beginCaptureStage(
      observe,
      "chromium-launch",
    );
    const launched: Awaited<ReturnType<typeof launchCaptureChromium>> =
      await launchCaptureChromium({
        chromium,
        backend: props.backend,
        env: props.env,
      });
    launchedChromium?.();
    return {
      render,
      backend: launched.backend,
      root: props.root,
      timeout,
      browser: launched.browser,
      page,
      observe,
    };
  } catch (error) {
    await page.close();
    throw error;
  }
}
