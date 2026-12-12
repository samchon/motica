import type { AutoMovieRenderDrawSession } from "@automovie/render";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieCliCaptureHost } from "../../capture/AutoMovieCliCaptureHost";
import type { IAutoMovieCliChromium } from "../../capture/IAutoMovieCliChromium";
import { openCaptureSession } from "./openCaptureSession";

type Page = Awaited<ReturnType<IAutoMovieCliChromium.IBrowser["newPage"]>>;
type OpenProps = AutoMovieRenderDrawSession.IOpenProps;

describe("openCaptureSession", () => {
  test("opens the subject on a new page with the host's address, backend and budget", async () => {
    const fixture: IFixture = createFixture(async (): Promise<never> => {
      throw new Error("refused");
    });
    await assert.rejects(
      openCaptureSession(fixture.host, { subject: "s01", props: { take: 2 } }),
      /refused/u,
    );
    assert.equal(fixture.opened.length, 1);
    const opened: OpenProps = fixture.opened[0]!;
    assert.equal(opened.page, fixture.page);
    assert.equal(opened.url, "http://127.0.0.1:5173/index.html");
    assert.deepEqual(opened.props, { subject: "s01", props: { take: 2 } });
    assert.equal(opened.backend, "swiftshader");
    assert.equal(opened.timeout, 120_000);
    // Without an observer neither the host nor the session observes.
    assert.equal("observe" in opened, false);
  });

  test("closes the new page when the session refuses to open", async () => {
    const fixture: IFixture = createFixture(async (): Promise<never> => {
      throw new Error("no draw port");
    });
    await assert.rejects(openCaptureSession(fixture.host, { subject: null, props: null }), /no draw port/u);
    assert.equal(fixture.closed(), 1);
  });

  test("forwards the page's own initialization error instead of waiting out the budget", async () => {
    const fixture: IFixture = createFixture(
      (): Promise<never> => new Promise<never>((): void => undefined),
    );
    const opening: Promise<AutoMovieRenderDrawSession> = openCaptureSession(fixture.host, {
      subject: null,
      props: null,
    });
    const cause: Error = new Error("SyntaxError in film.ts");
    await Promise.resolve();
    fixture.emitPageError(cause);
    await assert.rejects(opening, (error: Error): boolean => {
      assert.equal(error.message, "The draw page at http://127.0.0.1:5173/index.html failed during initialization");
      assert.equal(error.cause, cause);
      return true;
    });
    assert.equal(fixture.closed(), 1);
  });

  test("reports a crashed renderer before the draw timeout and closes its page", async () => {
    const fixture: IFixture = createFixture(async (): Promise<never> => {
      fixture.emitCrash();
      await Promise.resolve();
      throw new Error("draw timeout");
    });
    await assert.rejects(
      openCaptureSession(fixture.host, { subject: null, props: null }),
      /The draw page at http:\/\/127\.0\.0\.1:5173\/index\.html crashed/u,
    );
    assert.equal(fixture.closed(), 1);
  });

  test("prefers the session's observer and reports the new page as a host stage", async () => {
    const hostActivity: AutoMovieCliCaptureHost.Activity[] = [];
    const sessionObserver = (): void => undefined;
    const fixture: IFixture = createFixture(async (): Promise<never> => {
      throw new Error("stop");
    }, (activity: AutoMovieCliCaptureHost.Activity): void => {
      hostActivity.push(activity);
    });
    await assert.rejects(
      openCaptureSession(fixture.host, { subject: null, props: null, observe: sessionObserver }),
    );
    assert.equal(fixture.opened[0]!.observe, sessionObserver);
    assert.deepEqual(
      hostActivity.map((activity) => [activity.type, "stage" in activity ? activity.stage : null]),
      [
        ["requested", "browser-new-page"],
        ["acknowledged", "browser-new-page"],
      ],
    );
    const fallback: IFixture = createFixture(async (): Promise<never> => {
      throw new Error("stop");
    }, (): void => undefined);
    await assert.rejects(openCaptureSession(fallback.host, { subject: null, props: null }));
    assert.equal(fallback.opened[0]!.observe, fallback.host.observe);
  });
});

interface IFixture {
  host: Parameters<typeof openCaptureSession>[0];
  page: Page;
  opened: OpenProps[];
  closed(): number;
  emitPageError(error: Error): void;
  emitCrash(): void;
}

function createFixture(
  open: (props: OpenProps) => Promise<never>,
  observe?: AutoMovieCliCaptureHost.Observer,
): IFixture {
  const opened: OpenProps[] = [];
  let closes: number = 0;
  let pageError: ((error: Error) => void) | undefined;
  let crash: (() => void) | undefined;
  const refuse = async (): Promise<never> => {
    throw new Error("not used");
  };
  const page: Page = {
    addInitScript: refuse,
    goto: refuse,
    waitForFunction: refuse,
    evaluate: refuse,
    close: async (): Promise<void> => {
      closes += 1;
    },
    on: ((event: string, listener: (error?: Error) => void): void => {
      if (event === "pageerror") pageError = listener;
      if (event === "crash") crash = listener;
    }) as IAutoMovieCliChromium.IPageEvents,
  };
  return {
    host: {
      backend: "swiftshader",
      timeout: 120_000,
      observe,
      page: { url: "http://127.0.0.1:5173/index.html", close: refuse },
      browser: {
        version: (): string => "Chromium 1",
        newPage: async (): Promise<Page> => page,
        close: refuse,
      },
      render: {
        AutoMovieRenderDrawSession: {
          open: (props: OpenProps): Promise<never> => {
            opened.push(props);
            return open(props);
          },
        },
      },
    },
    page,
    opened,
    closed: (): number => closes,
    emitPageError: (error: Error): void => pageError?.(error),
    emitCrash: (): void => crash?.(),
  };
}
