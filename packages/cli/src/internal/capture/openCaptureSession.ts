import type { AutoMovieRenderDrawSession } from "@automovie/render";

import type { IAutoMovieCliCaptureSessionInput } from "../../capture/IAutoMovieCliCaptureSessionInput";
import type { IAutoMovieCliChromium } from "../../capture/IAutoMovieCliChromium";
import type { IOpenedCaptureHost } from "./IOpenedCaptureHost";
import { beginCaptureStage } from "./beginCaptureStage";

/** Open one subject on a new page, closing the page on admission failure. */
export async function openCaptureSession(
  host: Pick<
    IOpenedCaptureHost,
    "backend" | "browser" | "observe" | "page" | "timeout"
  > & {
    render: Pick<IOpenedCaptureHost["render"], "AutoMovieRenderDrawSession">;
  },
  props: IAutoMovieCliCaptureSessionInput,
): Promise<AutoMovieRenderDrawSession> {
  const openedPage: (() => void) | undefined = beginCaptureStage(
    host.observe,
    "browser-new-page",
  );
  const page: Awaited<ReturnType<IAutoMovieCliChromium.IBrowser["newPage"]>> =
    await host.browser.newPage();
  const observe: IAutoMovieCliCaptureSessionInput["observe"] =
    props.observe ?? host.observe;

  // A module can fail before installing the draw port, leaving only a timeout.
  // Forward its original browser error while the failed page is still alive.
  const failed: Promise<never> = new Promise((_resolve, reject): void => {
    page.on?.("crash", (): void => {
      const error: Error = new Error(`The draw page at ${host.page.url} crashed`);
      console.error(error.message);
      reject(error);
    });
    page.on?.("pageerror", (error: Error): void => {
      console.error("Draw page error:", error.stack ?? error.message);
      reject(
        new Error(
          `The draw page at ${host.page.url} failed during initialization`,
          { cause: error },
        ),
      );
    });
  });
  page.on?.(
    "console",
    (message: { type(): string; text(): string }): void => {
      if (message.type() === "error")
        console.error("Draw page console:", message.text());
      else if (message.type() === "info") {
        const text: string = message.text();
        if (text.startsWith("human.skin.cache ") || text.startsWith("human.skin.stage "))
          console.error(text);
      }
    },
  );
  try {
    openedPage?.();
    return await Promise.race([
      host.render.AutoMovieRenderDrawSession.open({
        page,
        url: host.page.url,
        props: { subject: props.subject, props: props.props },
        backend: host.backend,
        timeout: host.timeout,
        ...(observe === undefined ? {} : { observe }),
        ...(host.page.frameTransport === undefined
          ? {}
          : { frameTransport: host.page.frameTransport }),
      }),
      failed,
    ]);
  } catch (error) {
    await page.close();
    throw error;
  }
}
