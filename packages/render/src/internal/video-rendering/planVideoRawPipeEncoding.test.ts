import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRenderSpec,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import { planVideoEncoding } from "./planVideoEncoding";
import { planVideoRawPipeEncoding } from "./planVideoRawPipeEncoding";
import { requireVideoValue } from "../test/requireVideoValue";

describe("planVideoRawPipeEncoding", (): void => {
  const SPEC: IAutoMovieRenderSpec = {
    target: "production",
    frameFormat: { width: 1280, height: 720, fps: 24 },
    toneMapping: "none",
    codec: "h264",
    pixelFormat: "yuv420p",
    crf: 18,
  };

  test("replaces only the image-sequence input with rawvideo RGBA pipe:0 while preserving every output flag", (): void => {
    const filePlan: IAutoMovieVideoEncodingPlan = requireVideoValue(planVideoEncoding({
      spec: SPEC,
      durationSeconds: 2,
      frameDir: "frames",
      outputPath: "out/film.mp4",
      audio: "mix.wav",
    }));
    const pipePlan: IAutoMovieVideoEncodingPlan = requireVideoValue(planVideoRawPipeEncoding({
      spec: SPEC,
      durationSeconds: 2,
      frameDir: "frames",
      outputPath: "out/film.mp4",
      audio: "mix.wav",
    }));
    assert.equal(pipePlan.frameCount, filePlan.frameCount);
    assert.deepEqual(pipePlan.frameRate, filePlan.frameRate);
    assert.deepEqual(pipePlan.args.slice(0, 13), [
      "-v",
      "warning",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-video_size",
      "1280x720",
      "-framerate",
      "24",
      "-i",
      "pipe:0",
    ]);
    // Every flag after the picture input (soundtrack, codec, color, timescales, cut) is identical.
    assert.deepEqual(
      pipePlan.args.slice(13),
      filePlan.args.slice(filePlan.args.indexOf("-i") + 2),
    );
  });
});
