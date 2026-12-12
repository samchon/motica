import * as fs from "node:fs/promises";

import type { AutoMovieCliReviewTypes } from "../../review/AutoMovieCliReviewTypes";
import { planCaptureChromiumLaunch } from "../capture/planCaptureChromiumLaunch";

/** Record an inspector playback through a browser context. */
export async function recordReviewPlayback(
  props: AutoMovieCliReviewTypes.PlaybackProps,
): Promise<AutoMovieCliReviewTypes.PlaybackRecord> {
  const chromium: IRecordingChromium = props.chromium as IRecordingChromium;
  const plan: ReturnType<typeof planCaptureChromiumLaunch> =
    planCaptureChromiumLaunch("gpu", props.env);
  await fs.mkdir(props.out, { recursive: true });
  const browser: IRecordingBrowser = await chromium.launch({
    headless: true,
    args: [
      ...plan.args,
      "--autoplay-policy=no-user-gesture-required",
      "--disable-background-timer-throttling",
    ],
    ...(plan.executablePath === undefined
      ? {}
      : { executablePath: plan.executablePath }),
  });
  try {
    const viewport: IRecordingSize = {
      width: 1280,
      height: 900,
    };
    const context: IRecordingContext = await browser.newContext({
      viewport,
      recordVideo: { dir: props.out, size: viewport },
    });
    const page: IRecordingPage = await context.newPage();
    const errors: string[] = [];
    const failed: Promise<never> = new Promise((_resolve, reject): void => {
      page.on("pageerror", (error: Error): void => {
        errors.push(error.message);
        console.error("Inspector page error:", error.stack ?? error.message);
        reject(
          new Error(
            `The inspector page at ${props.url} failed during initialization`,
            { cause: error },
          ),
        );
      });
    });
    const play: IRecordingLocator = page
      .getByRole("button", { name: "Play", exact: true })
      .first();
    const readout: IRecordingLocator = page
      .locator("output", { hasText: READOUT })
      .first();
    await Promise.race([
      (async (): Promise<void> => {
        await page.goto(props.url, {
          waitUntil: "domcontentloaded",
          timeout: PREPARE,
        });
        await play.waitFor({ timeout: PREPARE });
        await readout.waitFor({ timeout: PREPARE });
      })(),
      failed,
    ]);

    // Press Play and read the readout for the observed seconds.
    await play.click();
    const started: number = performance.now();
    const readings: IRecordPlaybackImplementationReading[] = [];
    while (performance.now() - started < props.seconds * 1000) {
      readings.push({
        elapsedSeconds: (performance.now() - started) / 1000,
        text: await readout.innerText(),
      });
      await page.waitForTimeout(
        Math.min(
          READING,
          Math.max(1, props.seconds * 1000 - (performance.now() - started)),
        ),
      );
    }
    const video: IRecordingVideo | null = page.video();
    await context.close();
    if (video === null)
      throw new Error("The browser produced no playback recording");
    return { video: await video.path(), readings, errors };
  } finally {
    await browser.close();
  }
}

/**
 * Milliseconds the page may take to load and show its controls: ten minutes,
 * room for a film that prepares its performance before its first frame.
 */
const PREPARE: number = 600_000;

/**
 * Longest pause between two readings of the time readout, milliseconds.
 */
const READING: number = 500;

/**
 * The time readout the inspector shows: the second and the duration, such as
 * `1.25 / 12.00 s`.
 */
const READOUT: RegExp = /\d+\.\d+ \/ \d+\.\d+ s/u;

/**
 * The part of `playwright-core`'s `chromium` a playback recording calls.
 */
interface IRecordingChromium {
  launch(
    options: IRecordingChromiumLaunchOptions,
  ): Promise<IRecordingBrowser>;
}

interface IRecordingChromiumLaunchOptions {
  headless: true;
  args: string[];
  executablePath?: string;
}

/**
 * A launched browser that opens recording contexts.
 */
interface IRecordingBrowser {
  newContext(
    options: IRecordingBrowserNewContextOptions,
  ): Promise<IRecordingContext>;
  close(): Promise<void>;
}

interface IRecordingBrowserNewContextOptions {
  viewport: IRecordingSize;
  recordVideo: IRecordingBrowserNewContextOptionsRecordVideo;
}

interface IRecordingBrowserNewContextOptionsRecordVideo {
  dir: string;
  size: IRecordingSize;
}

/**
 * A viewport or recorded video size, in CSS pixels.
 */
interface IRecordingSize {
  width: number;
  height: number;
}

/**
 * A recording browser context.
 */
interface IRecordingContext {
  newPage(): Promise<IRecordingPage>;
  close(): Promise<void>;
}

/**
 * The page calls a recording makes.
 */
interface IRecordingPage {
  on(event: "pageerror", listener: (error: Error) => void): unknown;
  goto(url: string, options: IRecordingPageGotoOptions): Promise<unknown>;
  getByRole(
    role: "button",
    options: IRecordingPageGetByRoleOptions,
  ): IRecordingLocator;
  locator(
    selector: string,
    options: IRecordingPageLocatorOptions,
  ): IRecordingLocator;
  waitForTimeout(milliseconds: number): Promise<void>;
  video(): IRecordingVideo | null;
}

interface IRecordingPageGotoOptions {
  waitUntil: "domcontentloaded";
  timeout: number;
}

interface IRecordingPageGetByRoleOptions {
  name: string;
  exact: true;
}

interface IRecordingPageLocatorOptions {
  hasText: RegExp;
}

/**
 * A page's recorded video, whose file exists once its context closes.
 */
interface IRecordingVideo {
  path(): Promise<string>;
}

/**
 * A located element.
 */
interface IRecordingLocator {
  first(): IRecordingLocator;
  waitFor(options: IRecordingLocatorWaitForOptions): Promise<void>;
  click(): Promise<void>;
  innerText(): Promise<string>;
}

interface IRecordPlaybackImplementationReading {
  elapsedSeconds: number;
  text: string;
}

interface IRecordingLocatorWaitForOptions {
  timeout: number;
}
