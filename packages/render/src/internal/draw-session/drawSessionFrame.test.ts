import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieInspectionShade,
  IAutoMovieDrawCall,
  IAutoMovieDrawResult,
  IAutoMovieDrawnPass,
} from "@automovie/interface";

import { drawSessionFrame } from "./drawSessionFrame";
import type { IDrawSession } from "./IDrawSession";

describe("drawSessionFrame", (): void => {
  test("draws each pass of one second as a plain film request at the subject's size", async (): Promise<void> => {
    const calls: IAutoMovieDrawCall[] = [];
    const passes: IAutoMovieDrawnPass[] = await withDraw(
      async (call: IAutoMovieDrawCall): Promise<IAutoMovieDrawResult> => {
        calls.push(call);
        return result(call.request.shade === "beauty");
      },
      (): Promise<IAutoMovieDrawnPass[]> =>
        drawSessionFrame(session(), 1.5, ["beauty", "depth"], "delivery", "transparent", "beauty"),
    );
    assert.deepEqual(
      calls.map((call: IAutoMovieDrawCall): [AutoMovieInspectionShade, string, number, number, readonly number[], number] => [
        call.request.shade,
        call.view,
        call.width,
        call.height,
        call.frame,
        call.seconds,
      ]),
      [
        ["beauty", "film", 1, 1, [1.5], 1.5],
        ["depth", "film", 1, 1, [1.5], 1.5],
      ],
    );
    assert.deepEqual(
      calls.map((call: IAutoMovieDrawCall): [unknown, unknown, unknown] => [
        call.inspectionDiagnostics,
        call.omitInspectionDiagnostics,
        call.background,
      ]),
      [
        ["delivery", undefined, "transparent"],
        ["delivery", true, "transparent"],
      ],
    );
    assert.deepEqual(
      passes.map((pass: IAutoMovieDrawnPass): [AutoMovieInspectionShade, number[], boolean] => [
        pass.pass,
        [...pass.picture.pixels],
        pass.mouths !== undefined,
      ]),
      [
        ["beauty", [9, 8, 7, 255], true],
        ["depth", [9, 8, 7, 255], false],
      ],
    );
  });

  test("leaves the optional call members out when none is asked", async (): Promise<void> => {
    const calls: IAutoMovieDrawCall[] = [];
    await withDraw(
      async (call: IAutoMovieDrawCall): Promise<IAutoMovieDrawResult> => {
        calls.push(call);
        return result(false);
      },
      (): Promise<IAutoMovieDrawnPass[]> => drawSessionFrame(session(), 0, ["mask"]),
    );
    assert.deepEqual(
      ["inspectionDiagnostics", "omitInspectionDiagnostics", "background"].filter(
        (key: string): boolean => calls[0] !== undefined && Object.hasOwn(calls[0], key),
      ),
      [],
    );
  });
});

function result(speaks: boolean): IAutoMovieDrawResult {
  return {
    pixels: btoa("\u0009\u0008\u0007ÿ"),
    width: 1,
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
    ...(speaks ? { mouths: [{ actor: "ann", jaw: 4 }] } : {}),
  };
}

function session(): IDrawSession {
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
    observe: undefined,
    subject: {
      name: "person",
      width: 1,
      height: 1,
      fps: 24,
      durationSeconds: 2,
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
): Promise<T> {
  globalThis.__automovieDraw = {
    describe: async (): Promise<never> => {
      throw new Error("described while drawing");
    },
    speak: async (): Promise<void> => {},
    draw,
  };
  try {
    return await task();
  } finally {
    globalThis.__automovieDraw = undefined;
  }
}
