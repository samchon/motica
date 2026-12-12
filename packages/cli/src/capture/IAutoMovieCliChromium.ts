import type { IAutoMovieRenderDrawPage } from "@automovie/render";

import type { IAutoMovieCliChromiumLaunchOptions } from "./IAutoMovieCliChromiumLaunchOptions";

/**
 * Structural Chromium contract so capture can load the production's Playwright
 * at runtime.
 */
export interface IAutoMovieCliChromium {
  /** Launch headless. Use `executablePath` when supplied. */
  launch(
    options: IAutoMovieCliChromiumLaunchOptions,
  ): Promise<IAutoMovieCliChromium.IBrowser>;
}

/** The browser and page contracts a launch returns. */
export namespace IAutoMovieCliChromium {
  /** A launched browser: its version, its pages, and its end. */
  export interface IBrowser {
    /** The browser's version, such as `131.0.6778.33`. */
    version(): string;

    /** Open a fresh page. */
    newPage(): Promise<
      IAutoMovieRenderDrawPage & IAutoMovieCliChromium.IPageDiagnostics
    >;

    /** End the browser and every page it holds. */
    close(): Promise<void>;
  }

  /** A page's optional browser event subscription. */
  export interface IPageDiagnostics {
    /** Portable draw-only drivers may omit browser diagnostics. */
    on?: IAutoMovieCliChromium.IPageEvents;
  }

  /** Subscribe to renderer crashes, uncaught page errors or console messages. */
  export interface IPageEvents {
    /** A crashed renderer cannot deliver a JavaScript error. */
    (event: "crash", listener: () => void): unknown;

    /** Subscribe to uncaught page errors. */
    (event: "pageerror", listener: (error: Error) => void): unknown;

    /** Subscribe to console messages. */
    (
      event: "console",
      listener: (message: IAutoMovieCliChromium.IConsoleMessage) => void,
    ): unknown;
  }

  /** One message the page wrote to its console. */
  export interface IConsoleMessage {
    /** The message's console level, such as `log` or `error`. */
    type(): string;

    /** The message's text. */
    text(): string;
  }
}
