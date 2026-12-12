import { AutoMovieRenderCapture } from "@automovie/render";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieCliCaptureTypes } from "../../capture/AutoMovieCliCaptureTypes";
import { readCaptureHostOptions } from "./readCaptureHostOptions";

describe("readCaptureHostOptions", () => {
  const digest: string = "a".repeat(64);

  test("assigns distinct view defaults to drawn and decoded retained frames", () => {
    const cases: readonly [
      ReadonlyArray<readonly [string, string]>,
      AutoMovieCliCaptureTypes.IRetainedQuery,
    ][] = [
      [
        [
          ["retained", "record.json"], ["record-sha256", digest], ["frames", "143:146"],
          ["subject", "fixture"], ["projection-key", "key"],
        ],
        {
          record: "record.json",
          recordSha256: digest,
          subject: "fixture",
          view: "film",
          pass: "beauty",
          fromFrame: 143,
          endFrame: 146,
          source: { type: "drawn", projectionKey: "key" },
        },
      ],
      [
        [
          ["retained", "record.json"], ["record-sha256", digest], ["frames", "0:2"],
          ["subject", "clip"], ["video-sha256", digest], ["stream", "1"], ["limit", "2"],
        ],
        {
          record: "record.json",
          recordSha256: digest,
          subject: "clip",
          view: "file",
          pass: "beauty",
          fromFrame: 0,
          endFrame: 2,
          limit: 2,
          source: { type: "video", fileSha256: digest, streamIndex: 1 },
        },
      ],
    ];
    for (const [options, expected] of cases)
      assert.deepEqual(
        readCaptureHostOptions(new Map(options)).retained,
        expected,
      );
  });

  test("keeps the review rate rational and retains the decisive frame intervals", () => {
    const result: AutoMovieCliCaptureTypes.HostOptions =
      readCaptureHostOptions(new Map([
        ["review-rate", "30000/1001"],
        ["review-frames", "0:299"],
        ["decisive", "143:145,200:201"],
      ]));
    const expected: AutoMovieCliCaptureTypes.IReviewQuery = {
      frameRate: [30000, 1001],
      frames: [0, 299],
      decisive: [[143, 145], [200, 201]],
    };
    assert.deepEqual(result.review, expected);
  });

  test("rejects incomplete lookups, fractional indices and incompatible read modes", () => {
    const drawn: ReadonlyArray<readonly [string, string]> = [
      ["retained", "r.json"], ["subject", "s"], ["projection-key", "k"], ["frames", "0:1"],
    ];
    const review: ReadonlyArray<readonly [string, string]> = [
      ["review-rate", "24"], ["review-frames", "0:23"],
    ];
    const cases: readonly [
      ReadonlyArray<readonly [string, string]>,
      RegExp,
    ][] = [
      [drawn, /needs --record-sha256/u],
      [
        [...drawn, ["record-sha256", digest], ["frames", "0.5:1"]],
        /--frames .* is not a whole number/u,
      ],
      [
        [
          ["retained", "r.json"], ["record-sha256", digest], ["frames", "0:1"],
          ["subject", "s"], ["video-sha256", digest],
        ],
        /--video-sha256 and --stream go together/u,
      ],
      [[["module", "scene.ts"], ...review], /^Capture --review-rate takes no --module$/u],
      [[...drawn, ["record-sha256", digest], ...review], /not both/u],
      [
        [["review-rate", "30/1/2"], ["review-frames", "0:29"]],
        /--review-rate "30\/1\/2" is not <n> or <n>\/<d>/u,
      ],
      [
        [["retained", "r.json"], ["record-sha256", digest], ["frames", "0:1"], ["projection-key", "k"]],
        /--retained needs --subject <name>/u,
      ],
    ];
    for (const [options, reason] of cases)
      assert.throws(
        () => readCaptureHostOptions(new Map(options)),
        { message: reason },
      );
  });

  test("keeps the draw budget out of the Render request with a two-minute default", () => {
    for (const [raw, timeout] of [
      [undefined, 120_000],
      ["600000", 600_000],
    ] as const) {
      const input: Map<string, string> = new Map([
        ["module", "src/scene.ts"],
        ["subject", "opening"],
      ]);
      if (raw !== undefined) input.set("timeout-ms", raw);
      const options = readCaptureHostOptions(input);
      assert.equal(options.timeout, timeout);
      assert.deepEqual([...options.request], [["subject", "opening"]]);
      assert.equal(input.get("timeout-ms"), raw);
    }
  });

  test("draws on the GPU unless software rendering is asked for", () => {
    for (const [raw, backend] of [
      [undefined, "gpu"],
      ["gpu", "gpu"],
      ["software", "software"],
    ] as const) {
      const input: Map<string, string> = new Map([["module", "src/scene.ts"]]);
      if (raw !== undefined) input.set("backend", raw);
      const options = readCaptureHostOptions(input);
      assert.equal(options.backend, backend);
      assert.deepEqual([...options.request], []);
    }
    assert.throws(
      () =>
        readCaptureHostOptions(
          new Map([["module", "src/scene.ts"], ["backend", "cpu"]]),
        ),
      /Capture --backend "cpu" is not gpu or software/u,
    );
  });

  test("keeps resume a valueless drawn-capture switch outside the Render request", () => {
    const input = AutoMovieRenderCapture.readArguments([
      "--module", "src/take.ts", "--resume", "--subject", "exit",
    ]);
    const options = readCaptureHostOptions(input);
    assert.equal(options.module, "src/take.ts");
    assert.equal(options.resume, true);
    assert.deepEqual([...options.request], [["subject", "exit"]]);
    assert.equal(input.get("resume"), "");
    assert.equal(readCaptureHostOptions(new Map([["module", "src/take.ts"]])).resume, false);
  });

  test("reports a valued resume switch and refuses genuinely non-drawn captures", () => {
    const cases: readonly [string[], RegExp][] = [
      [["--module", "src/take.ts", "--resume=yes"], /switch and takes no value/u],
      [["--file", "take.mp4", "--resume"], /^Capture --resume applies only to a drawn subject's --module$/u],
      [[
        "--retained", "journal.json", "--record-sha256", digest,
        "--frames", "1:3", "--subject", "exit", "--projection-key", "camera", "--resume",
      ], /^Capture --resume applies only to a drawn subject's --module$/u],
      [["--review-rate", "24", "--review-frames", "2:5", "--resume"], /^Capture --resume applies only to a drawn subject's --module$/u],
    ];
    for (const [args, reason] of cases)
      assert.throws(
        () => readCaptureHostOptions(AutoMovieRenderCapture.readArguments(args)),
        { message: reason },
      );
  });

  test("refuses every option a video file or read mode would leave unread", () => {
    const lookup: readonly string[] = [
      "--retained", "journal.json", "--record-sha256", digest,
      "--frames", "1:3", "--subject", "exit", "--projection-key", "camera",
    ];
    const plan: readonly string[] = ["--review-rate", "24", "--review-frames", "2:5"];
    const cases: readonly [readonly string[], string][] = [
      [["--file", "take.mp4", "--props", "props.json"], "Capture --props applies only to a drawn subject's --module"],
      [["--file", "take.mp4", "--backend", "software"], "Capture --backend applies only to a drawn subject's --module"],
      [["--file", "take.mp4", "--timeout-ms", "5000"], "Capture --timeout-ms applies only to a drawn subject's --module"],
      [["--file", "take.mp4", "--world-root", "hero=hero/root"], "Capture --world-root applies only to a drawn subject's --module"],
      [[...lookup, "--out", "media/lookup"], "Capture --retained takes no --out"],
      [[...lookup, "--file", "take.mp4"], "Capture --retained takes no --file"],
      [[...lookup, "--at", "1"], "Capture --retained takes no --at"],
      [[...lookup, "--backend", "software"], "Capture --backend applies only to a drawn subject's --module"],
      [[...plan, "--subject", "exit"], "Capture --review-rate takes no --subject"],
      [[...plan, "--out", "media/plan"], "Capture --review-rate takes no --out"],
      [[...plan, "--props", "props.json"], "Capture --props applies only to a drawn subject's --module"],
    ];
    for (const [args, message] of cases)
      assert.throws(
        () => readCaptureHostOptions(AutoMovieRenderCapture.readArguments([...args])),
        { message },
        args.join(" "),
      );
    // A video file still takes its folder and the request that names it.
    const file: AutoMovieCliCaptureTypes.HostOptions = readCaptureHostOptions(
      AutoMovieRenderCapture.readArguments(["--file", "take.mp4", "--out", "media/take", "--subject", "take"]),
    );
    assert.deepEqual([file.file, file.out, [...file.request]], ["take.mp4", "media/take", [["subject", "take"]]]);
  });
});
