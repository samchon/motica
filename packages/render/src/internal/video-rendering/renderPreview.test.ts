import assert from "node:assert/strict";
import type { IAutoMovieDrawCall, IAutoMovieDrawnPicture } from "@automovie/interface";
import { test } from "vitest";

import type { IAutoMovieRenderDrawnVideoProps } from "../../draw/IAutoMovieRenderDrawnVideoProps";
import type { IAutoMovieRenderPreviewProps } from "../../draw/IAutoMovieRenderPreviewProps";
import { AutoMovieRenderInspectionRequest } from "../../scene/AutoMovieRenderInspectionRequest";
import { requireVideoValue } from "../test/requireVideoValue";
import { renderPreview } from "./renderPreview";

test("feeds exactly the source interval through the selected diagnostic view and retimes its samples", async (): Promise<void> => {
  const calls: IAutoMovieDrawCall[] = [];
  const encoded: number[] = [];
  const overlay: boolean = true;
  const request: IAutoMovieRenderPreviewProps["request"] =
    AutoMovieRenderInspectionRequest.parseRequest((key: string): string | undefined =>
      key === "shade" ? "clay" : key === "grid" ? "-4,-4,4,4" : undefined,
    );
  const video = requireVideoValue(await renderPreview({
    session: {
      subject: { durationSeconds: 12 },
      draw: async (call: IAutoMovieDrawCall): Promise<Pick<IAutoMovieDrawnPicture, "picture">> => {
        const value: number = calls.push(call);
        const pixels: Uint8ClampedArray = new Uint8ClampedArray(16).fill(value);
        return { picture: { width: 2, height: 2, pixels } };
      },
    },
    spec: { target: "film", toneMapping: "none", codec: "h264", pixelFormat: "yuv420p", crf: 18 },
    from: 2, to: 4, fps: 10, width: 2, height: 2, slowMotion: 0.2,
    view: "side@focus=actor", request, overlay, outputPath: "preview.mp4",
    streamEncode: {
      begin: async (args: readonly string[], format: IAutoMovieRenderDrawnVideoProps.IStreamFormat): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => {
        assert.deepEqual(format.frameRate, { numerator: 2, denominator: 1 });
        assert.equal(format.frameCount, 20);
        assert.ok(args.includes("-an"));
        assert.equal(args[args.indexOf("-t") + 1], "10");
        assert.equal(args.at(-1), "preview.mp4");
        return {
          writeFrame: async ({ rgba }): Promise<void> => { encoded.push(rgba[0]!); },
          end: async (): Promise<void> => { assert.equal(encoded.length, 20); },
          abort: async (): Promise<never> => { throw new Error("Unexpected abort"); },
        };
      },
    },
  }));
  assert.equal(calls[0]?.seconds, 2);
  assert.equal(calls[19]?.seconds, 3.9);
  assert.equal(calls[0]?.frame.length, 20);
  assert.deepEqual(calls.at(-1)?.frame, []);
  assert.deepEqual(calls.map((call) => call.request), Array.from({ length: 20 }, () => request));
  assert.ok(calls.every((call) => call.view === "side@focus=actor" && call.drawInspectionDiagnostics));
  assert.equal(new Set(video.frames.map((frame) => frame.hash)).size, 20);
  assert.deepEqual(encoded, Array.from({ length: 20 }, (_, index) => index + 1));
});

test("returns the encoder's original failure and releases an interrupted stream", async (): Promise<void> => {
  const cause: Error = new Error("Encoder rejected the first frame");
  const request: IAutoMovieRenderPreviewProps["request"] =
    AutoMovieRenderInspectionRequest.parseRequest((): undefined => undefined);
  let drawn: number = 0;
  let aborted: number = 0;
  const result: Awaited<ReturnType<typeof renderPreview>> = await renderPreview({
    session: {
      subject: { durationSeconds: 3 },
      draw: async (): Promise<Pick<IAutoMovieDrawnPicture, "picture">> => {
        ++drawn;
        return { picture: { width: 2, height: 2, pixels: new Uint8ClampedArray(16) } };
      },
    },
    spec: { target: "film", toneMapping: "none", codec: "h264", pixelFormat: "yuv420p", crf: 18 },
    from: 1, to: 2, fps: 2, width: 2, height: 2, slowMotion: 1,
    view: "side@focus=actor", request, overlay: false, outputPath: "preview.mp4",
    streamEncode: {
      begin: async (): Promise<IAutoMovieRenderDrawnVideoProps.IStreamEncoderSession> => ({
        writeFrame: async (): Promise<never> => { throw cause; },
        end: async (): Promise<never> => assert.fail("An interrupted stream cannot finish"),
        abort: async (): Promise<void> => { ++aborted; },
      }),
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]?.kind, "encode");
  assert.equal(result.errors[0]?.value, cause);
  assert.equal(result.errors[0]?.location?.filmTime, 1);
  assert.equal(drawn, 1);
  assert.equal(aborted, 1);
});
