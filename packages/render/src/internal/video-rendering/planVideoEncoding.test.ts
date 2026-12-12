import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRenderSpec,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import { planVideoEncoding } from "./planVideoEncoding";
import { requireVideoValue } from "../test/requireVideoValue";

function spec(fps: number, width: number = 64, height: number = 36): IAutoMovieRenderSpec {
  return {
    target: "clip",
    frameFormat: { fps, width, height },
    toneMapping: "none",
    codec: "h264",
    pixelFormat: "yuv420p",
    crf: 20,
  };
}

function value(args: string[], flag: string): string | undefined {
  const index: number = args.indexOf(flag);
  return index < 0 ? undefined : args[index + 1];
}

describe("planVideoEncoding", (): void => {
  test("pins an integer rate, the frame count and the runtime without a soundtrack", (): void => {
    const plan: IAutoMovieVideoEncodingPlan = requireVideoValue(planVideoEncoding({
      spec: spec(24),
      durationSeconds: 2,
      frameDir: "frames",
      outputPath: "out.mp4",
      audio: null,
    }));
    assert.equal(plan.frameCount, 48);
    assert.deepEqual(plan.frameRate, { numerator: 24, denominator: 1 });
    assert.deepEqual(plan.args.slice(0, 2), ["-v", "warning"]);
    assert.equal(value(plan.args, "-framerate"), "24");
    assert.equal(value(plan.args, "-r"), "24");
    assert.equal(value(plan.args, "-i"), "frames/frame_%05d.png");
    assert.equal(value(plan.args, "-movie_timescale"), "24");
    assert.equal(value(plan.args, "-video_track_timescale"), "24");
    assert.equal(value(plan.args, "-frames:v"), "48");
    assert.equal(value(plan.args, "-map"), "0:v:0");
    assert.equal(value(plan.args, "-t"), "2");
    assert.ok(plan.args.includes("-an"));
    assert.equal(plan.args.at(-1), "out.mp4");
    assert.equal(plan.args.filter((arg: string): boolean => arg === "out.mp4").length, 1);
  });

  test("writes a fractional rate as its exact rational and the runtime in its ticks", (): void => {
    // 12.5 fps is 25/2: each frame lasts 2 ticks of a 25 Hz clock, 25 frames are 2 s.
    const plan: IAutoMovieVideoEncodingPlan = requireVideoValue(planVideoEncoding({
      spec: spec(12.5),
      durationSeconds: 2,
      frameDir: "f",
      outputPath: "o.mp4",
      audio: null,
    }));
    assert.deepEqual(plan.frameRate, { numerator: 25, denominator: 2 });
    assert.equal(value(plan.args, "-framerate"), "25/2");
    assert.equal(value(plan.args, "-r"), "25/2");
    assert.equal(value(plan.args, "-movie_timescale"), "25");
    assert.equal(value(plan.args, "-t"), "2");
  });

  test("adds the soundtrack as the second input, padded and cut as 48 kHz stereo AAC", (): void => {
    const plan: IAutoMovieVideoEncodingPlan = requireVideoValue(planVideoEncoding({
      spec: spec(24),
      durationSeconds: 1,
      frameDir: "f",
      outputPath: "o.mp4",
      audio: "voice.wav",
    }));
    const inputs: string[] = plan.args.flatMap((arg: string, index: number): string[] =>
      arg === "-i" ? plan.args.slice(index + 1, index + 2) : [],
    );
    assert.deepEqual(inputs, ["f/frame_%05d.png", "voice.wav"]);
    const maps: string[] = plan.args.flatMap((arg: string, index: number): string[] =>
      arg === "-map" ? plan.args.slice(index + 1, index + 2) : [],
    );
    assert.deepEqual(maps, ["0:v:0", "1:a:0"]);
    const audio: IEncoderOption[] = [
      { flag: "-af", expected: "apad" },
      { flag: "-c:a", expected: "aac" },
      { flag: "-b:a", expected: "192k" },
      { flag: "-ar", expected: "48000" },
      { flag: "-ac", expected: "2" },
    ];
    for (const { flag, expected } of audio)
      assert.equal(value(plan.args, flag), expected, flag);
    assert.equal(plan.args.includes("-an"), false);
    // The duration still cuts the padded soundtrack after the last frame.
    assert.ok(plan.args.indexOf("-t") > plan.args.indexOf("-ac"));
  });

  test("refuses a clock that is not a whole number of frames in range", (): void => {
    const clocks: IClock[] = [
      { fps: 24, duration: 1.01 },
      { fps: 24, duration: 0 },
      { fps: 0, duration: 1 },
      { fps: -24, duration: 1 },
      { fps: 1_000_001, duration: 1 },
    ];
    for (const { fps, duration } of clocks) {
      const result: ReturnType<typeof planVideoEncoding> = planVideoEncoding({ spec: spec(fps), durationSeconds: duration, frameDir: "f", outputPath: "o", audio: null });
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.kind, "clock");
      assert.match(
        result.errors[0]?.reason ?? "",
        /is not a whole number of frames from 1 to 1000000/,
        `${duration} s at ${fps} fps`,
      );
    }
    // A million frames is the largest admitted clock.
    assert.equal(
      requireVideoValue(planVideoEncoding({ spec: spec(1), durationSeconds: 1_000_000, frameDir: "f", outputPath: "o", audio: null })).frameCount,
      1_000_000,
    );
  });

  test("refuses an odd or empty raster and a blank soundtrack path", (): void => {
    const rasters: IRaster[] = [
      { width: 63, height: 36 },
      { width: 64, height: 35 },
      { width: 0, height: 36 },
      { width: -2, height: 36 },
    ];
    for (const { width, height } of rasters) {
      const result: ReturnType<typeof planVideoEncoding> = planVideoEncoding({ spec: spec(24, width, height), durationSeconds: 1, frameDir: "f", outputPath: "o", audio: null });
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.kind, "raster");
      assert.match(
        result.errors[0]?.reason ?? "",
        new RegExp(`raster of ${width}x${height} is not positive and even`),
      );
    }
    const blank: ReturnType<typeof planVideoEncoding> = planVideoEncoding({ spec: spec(24), durationSeconds: 1, frameDir: "f", outputPath: "o", audio: "  " });
    assert.equal(blank.success, false);
    assert.equal(blank.value, null);
    assert.equal(blank.errors[0]?.kind, "audio");
    assert.match(blank.errors[0]?.reason ?? "", /soundtrack path is blank/);
  });
});

interface IEncoderOption {
  flag: string;
  expected: string;
}

interface IClock {
  fps: number;
  duration: number;
}

interface IRaster {
  width: number;
  height: number;
}
