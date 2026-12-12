import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieDrawCall,
  IAutoMovieDrawResult,
  IAutoMovieDrawnPicture,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawActivity } from "../../draw/IAutoMovieRenderDrawActivity";
import type { IAutoMovieRenderDrawFrameTransport } from "../../draw/IAutoMovieRenderDrawFrameTransport";
import { parseInspectionRequest } from "../inspection-identity/parseInspectionRequest";
import { drawSessionCall } from "./drawSessionCall";
import type { IDrawSession } from "./IDrawSession";

describe("drawSessionCall", (): void => {
  const call: IAutoMovieDrawCall = {
    seconds: 0.5,
    view: "film",
    request: parseInspectionRequest((): undefined => undefined),
    width: 2,
    height: 1,
    frame: [0.5],
    scale: 1,
  };

  test("draws through the page's draw function and decodes its pixels, reporting the pass", async (): Promise<void> => {
    const activity: IAutoMovieRenderDrawActivity[] = [];
    const asked: IAutoMovieDrawCall[] = [];
    const drawn: IAutoMovieDrawnPicture = await withDraw(
      async (received: IAutoMovieDrawCall): Promise<IAutoMovieDrawResult> => {
        asked.push(received);
        return result(btoa("\u0001\u0002\u0003ÿ\u0004\u0005\u0006ÿ"));
      },
      (): Promise<IAutoMovieDrawnPicture> =>
        drawSessionCall(
          session((event: IAutoMovieRenderDrawActivity): void => {
            activity.push(event);
          }),
          call,
          "Frame at 0.5 s",
        ),
    );
    assert.deepEqual(asked, [call]);
    assert.deepEqual([...drawn.picture.pixels], [1, 2, 3, 255, 4, 5, 6, 255]);
    assert.deepEqual([drawn.picture.width, drawn.picture.height], [2, 1]);
    assert.equal(drawn.result.pixels, btoa("\u0001\u0002\u0003ÿ\u0004\u0005\u0006ÿ"));
    assert.deepEqual(activity[0], {
      type: "requested",
      stage: "draw-pass",
      seconds: 0.5,
      pass: "beauty",
      budgetMilliseconds: 1000,
    });
    assert.equal(activity[1]?.type, "acknowledged");
  });

  test("refuses a picture of another size than the call asked", async (): Promise<void> => {
    await assert.rejects(
      withDraw(
        async (): Promise<IAutoMovieDrawResult> => ({ ...result(btoa("\u0000\u0000\u0000\u0000")), width: 1 }),
        (): Promise<IAutoMovieDrawnPicture> => drawSessionCall(session(undefined), call, "Frame at 0.5 s"),
      ),
      { message: "The page drew 1x1 pixels where 2x1 were asked" },
    );
  });

  test("transfers raw RGBA bytes through the host binary frame transport without Base64", async (): Promise<void> => {
    const raw: Uint8Array = Uint8Array.from([
      10, 20, 30, 255,
      40, 50, 60, 128,
    ]);
    const store: Map<string, Uint8Array> = new Map();
    const discarded: string[] = [];
    const transport: IAutoMovieRenderDrawFrameTransport = {
      url: (id: string, bytes: number): string => {
        assert.equal(bytes, raw.byteLength);
        return `http://127.0.0.1:9999/__automovie/frame?id=${id}`;
      },
      take: (id: string): Uint8Array | undefined => {
        const value: Uint8Array | undefined = store.get(id);
        store.delete(id);
        return value;
      },
      discard: (id: string): void => {
        discarded.push(id);
        store.delete(id);
      },
    };
    const endpoints: string[] = [];
    const drawn: IAutoMovieDrawnPicture = await withDraw(
      async (): Promise<never> => {
        throw new Error("Base64 draw should not be called when binary transport is available");
      },
      (): Promise<IAutoMovieDrawnPicture> =>
        drawSessionCall(
          { ...session(undefined), frameTransport: transport, sessionId: 7, transferSequence: 0 },
          call,
          "Frame at 0.5 s",
        ),
      async (_received: IAutoMovieDrawCall, endpoint: string): Promise<IAutoMovieDrawResult> => {
        endpoints.push(endpoint);
        const id: string = new URL(endpoint).searchParams.get("id")!;
        store.set(id, raw);
        return {
          ...result(""),
          labels: [{ text: "hero", x: 1, y: 0 }],
        };
      },
    );
    assert.deepEqual(endpoints, ["http://127.0.0.1:9999/__automovie/frame?id=7-1"]);
    assert.deepEqual(discarded, ["7-1"]);
    assert.equal(store.size, 0);
    assert.deepEqual([...drawn.picture.pixels], [...raw]);
    assert.deepEqual(drawn.result.labels, [{ text: "hero", x: 1, y: 0 }]);
  });

  test("discards buffered binary pixels when the transferred byte count disagrees with the raster", async (): Promise<void> => {
    const store: Map<string, Uint8Array> = new Map();
    const transport: IAutoMovieRenderDrawFrameTransport = {
      url: (id: string): string => `http://127.0.0.1:9999/__automovie/frame?id=${id}`,
      take: (id: string): Uint8Array | undefined => {
        const value: Uint8Array | undefined = store.get(id);
        store.delete(id);
        return value;
      },
      discard: (id: string): void => {
        store.delete(id);
      },
    };
    await assert.rejects(
      withDraw(
        async (): Promise<never> => {
          throw new Error("Base64 draw should not be called");
        },
        (): Promise<IAutoMovieDrawnPicture> =>
          drawSessionCall(
            { ...session(undefined), frameTransport: transport, sessionId: 2, transferSequence: 0 },
            call,
            "Frame at 0.5 s",
          ),
        async (_received: IAutoMovieDrawCall, endpoint: string): Promise<IAutoMovieDrawResult> => {
          const id: string = new URL(endpoint).searchParams.get("id")!;
          store.set(id, new Uint8Array([1, 2, 3]));
          return result("");
        },
      ),
      { message: "The page returned 3 bytes for a 2x1 RGBA picture of 8" },
    );
    assert.equal(store.size, 0);
  });

  // Node fires timers in due order, so each case below holds however late a
  // loaded machine fires them.
  test("starts a call's timeout once the call before it has answered", async (): Promise<void> => {
    // Both are asked at once: the first answers at 60 ms and the second at
    // 120 ms, inside the 100 ms it has from the first one's answer.
    const timed: IDrawSession = { ...session(undefined), timeout: 100 };
    const drawn: IAutoMovieDrawnPicture[] = await withDraw(
      (received: IAutoMovieDrawCall): Promise<IAutoMovieDrawResult> =>
        later(received.seconds === 0 ? 60 : 120, result(PIXELS)),
      (): Promise<IAutoMovieDrawnPicture[]> =>
        Promise.all([
          drawSessionCall(timed, { ...call, seconds: 0, frame: [0] }, "Frame at 0 s"),
          drawSessionCall(timed, call, "Frame at 0.5 s"),
        ]),
    );
    assert.deepEqual(
      drawn.map((picture: IAutoMovieDrawnPicture): number[] => [...picture.picture.pixels]),
      [DECODED, DECODED],
    );
  });

  test("starts the next call's timeout when a call runs out of its own", async (): Promise<void> => {
    // The first never answers and fails at 100 ms; the second answers at
    // 150 ms, inside the 100 ms it has from that failure.
    const timed: IDrawSession = { ...session(undefined), timeout: 100 };
    const settled: PromiseSettledResult<IAutoMovieDrawnPicture>[] = await withDraw(
      (received: IAutoMovieDrawCall): Promise<IAutoMovieDrawResult> =>
        received.seconds === 0 ? new Promise<never>((): void => {}) : later(150, result(PIXELS)),
      (): Promise<PromiseSettledResult<IAutoMovieDrawnPicture>[]> =>
        Promise.allSettled([
          drawSessionCall(timed, { ...call, seconds: 0, frame: [0] }, "Frame at 0 s"),
          drawSessionCall(timed, call, "Frame at 0.5 s"),
        ]),
    );
    assert.deepEqual(
      settled.map((outcome: PromiseSettledResult<IAutoMovieDrawnPicture>): string =>
        outcome.status === "fulfilled"
          ? `drawn ${[...outcome.value.picture.pixels].join(",")}`
          : outcome.reason instanceof Error
            ? outcome.reason.message
            : String(outcome.reason),
      ),
      [
        "Frame at 0 s did not finish within 0.1 s; the browser did not acknowledge completion",
        `drawn ${DECODED.join(",")}`,
      ],
    );
  });
});

/** Two pixels, Base64-encoded as the page returns them. */
const PIXELS: string = btoa("\u0001\u0002\u0003ÿ\u0004\u0005\u0006ÿ");

/** {@link PIXELS} decoded. */
const DECODED: number[] = [1, 2, 3, 255, 4, 5, 6, 255];

/** Settle with `value` after `milliseconds`. */
function later<T>(milliseconds: number, value: T): Promise<T> {
  return new Promise<T>((resolve: (value: T) => void): void => {
    setTimeout((): void => resolve(value), milliseconds);
  });
}

function result(pixels: string): IAutoMovieDrawResult {
  return {
    pixels,
    width: 2,
    height: 1,
    labels: [],
    legend: [],
    camera: {
      view: "film",
      projection: "perspective",
      position: { x: 0, y: 1, z: 3 },
      target: { x: 0, y: 1, z: 0 },
      up: { x: 0, y: 1, z: 0 },
      fovDeg: 45,
      metresPerPixel: null,
      near: 0.1,
      far: 100,
    },
    resolved: [],
  };
}

function session(
  observe: ((activity: IAutoMovieRenderDrawActivity) => void) | undefined,
): IDrawSession {
  return {
    page: {
      addInitScript: async (): Promise<void> => {},
      goto: async (): Promise<null> => null,
      waitForFunction: async (): Promise<unknown> => true,
      // The page evaluates the session's own task against its globals.
      evaluate: <A, R>(task: (arg: A) => Promise<R>, arg: A): Promise<R> => task(arg),
      close: async (): Promise<void> => {},
    },
    timeout: 1000,
    answered: Promise.resolve(),
    observe,
    subject: {
      name: "person",
      width: 2,
      height: 1,
      fps: 24,
      durationSeconds: 1,
      views: [],
      drawables: [],
      marks: [],
    },
    renderer: "ANGLE (SwiftShader)",
    backend: "swiftshader; ANGLE (SwiftShader)",
  };
}

async function withDraw<T>(
  draw: (call: IAutoMovieDrawCall) => Promise<IAutoMovieDrawResult>,
  task: () => Promise<T>,
  drawToEndpoint?: (
    call: IAutoMovieDrawCall,
    endpoint: string,
  ) => Promise<IAutoMovieDrawResult>,
): Promise<T> {
  globalThis.__automovieDraw = {
    describe: async (): Promise<never> => {
      throw new Error("described while drawing");
    },
    speak: async (): Promise<void> => {},
    draw,
    ...(drawToEndpoint === undefined ? {} : { drawToEndpoint }),
  };
  try {
    return await task();
  } finally {
    globalThis.__automovieDraw = undefined;
  }
}
