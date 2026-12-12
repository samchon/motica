import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { REVIEW_OPTIONS } from "./REVIEW_OPTIONS";
import type { AutoMovieCliReviewTypes } from "../../review/AutoMovieCliReviewTypes";
import { readReviewOptions } from "./readReviewOptions";

describe("readReviewOptions", () => {
  const file: readonly [string, string] = ["file", "film.mp4"];
  const mark: readonly [string, string] = ["mark", "old/review.json"];
  const at: readonly [string, string] = ["at", "0.12"];
  const note: readonly [string, string] = ["note", "Review the hands"];
  const url: readonly [string, string] = ["url", "http://127.0.0.1:5173/"];
  const from: readonly [string, string] = ["from", "0.1"];
  const to: readonly [string, string] = ["to", "0.2"];
  const pick: readonly [string, string] = ["pick", "0.42:0.61,0.5:0.9"];
  const module: readonly [string, string] = ["module", "src/subjects.ts"];
  const props: readonly [string, string] = ["props", "case.json"];
  const reviewer: readonly [string, string] = ["reviewer", "Director"];
  const decision: readonly [string, string] = ["decision", "accepted"];

  test("admits a local inspector recording and keeps its path and duration", () => {
    const cases: readonly [string, string, number, string | null][] = [
      ["http://127.0.0.1:5173/?subject=starter", "12.5", 12.5, null],
      ["http://localhost:5173/", "86400", 86_400, "media/review"],
    ];
    for (const [address, duration, seconds, out] of cases) {
      const input: [string, string][] = [["url", address], ["seconds", duration]];
      if (out !== null) input.push(["out", out]);
      const result: AutoMovieCliReviewTypes.Options =
        readReviewOptions(new Map(input));
      assert.ok(result.type === "inspector");
      assert.equal(result.url, address);
      assert.equal(result.out, out);
      assert.ok(Math.abs(result.seconds - seconds) <= 1e-12);
    }
  });

  test("refuses incomplete, nonlocal and out-of-budget inspector requests", () => {
    const cases: readonly [
      ReadonlyArray<readonly [string, string]>,
      RegExp,
    ][] = [
      [[["seconds", "3"]], /needs --url/u],
      [[url], /--seconds/u],
      [
        [["url", "http://example.com/"], ["seconds", "3"]],
        /on this machine/u,
      ],
      [
        [["url", "https://127.0.0.1/"], ["seconds", "3"]],
        /on this machine/u,
      ],
      ...["0", "-1", "86401", "soon"].map(
        (seconds: string): [ReadonlyArray<readonly [string, string]>, RegExp] => [
          [url, ["seconds", seconds]],
          /above 0 and at most 86400/u,
        ],
      ),
      [[url, ["seconds", "3"], module], /--module needs --file or --mark/u],
    ];
    for (const [input, reason] of cases)
      assert.throws(() => readReviewOptions(new Map(input)), reason);
  });

  test("distinguishes point, interval and replay operations and preserves pick inputs", () => {
    const cases: readonly [
      ReadonlyArray<readonly [string, string]>,
      AutoMovieCliReviewTypes.Options["type"],
    ][] = [
      [[file, at, note], "create"],
      [[file, at, note, reviewer, decision, ["viewed", "still"]], "create"],
      [[file, at, note, pick, module, props], "create"],
      [[file, from, to, note, reviewer, decision, ["viewed", "listening"]], "create"],
      [[mark, file, from, to, reviewer, decision, ["viewed", "playback"]], "rebind"],
      [[mark], "replay"],
      [[["file", "archive.mp4"], mark], "replay"],
    ];
    for (const [input, expected] of cases)
      assert.equal(readReviewOptions(new Map(input)).type, expected);

    const picked: AutoMovieCliReviewTypes.Options =
      readReviewOptions(new Map([file, at, note, pick, module, props]));
    assert.ok(picked.type === "create");
    assert.deepEqual(
      [picked.pick, picked.module, picked.props],
      ["0.42:0.61,0.5:0.9", "src/subjects.ts", "case.json"],
    );
    const plain: AutoMovieCliReviewTypes.Options =
      readReviewOptions(new Map([file, at, note]));
    assert.ok(!("pick" in plain) && !("module" in plain) && !("props" in plain));
    assert.deepEqual(
      [...REVIEW_OPTIONS].sort(),
      [
        "at", "decision", "file", "from", "mark", "module", "note", "out",
        "pick", "props", "reviewer", "seconds", "to", "url", "viewed",
      ].sort(),
    );
  });

  test("refuses conflicting review positions and incomplete review or pick options", () => {
    const cases: readonly [
      ReadonlyArray<readonly [string, string]>,
      RegExp,
    ][] = [
      [[file, at, from, to], /--at excludes/u],
      [[file, at, note, decision], /together/u],
      [
        [file, at, note, reviewer, decision, ["viewed", "listening"]],
        /need --from and --to/u,
      ],
      [
        [file, from, to, note, reviewer, decision, ["viewed", "still"]],
        /Still review needs --at/u,
      ],
      [[mark, at], /Review --at, --from and --to need --file/u],
      [[file, at, note, url], /apply only to inspector recording/u],
      [[mark, note], /explicit position/u],
      [[file, from, to, note, pick, module], /with --at/u],
      [[file, at, note, pick], /--module/u],
      [[file, at, note, pick, props], /--props needs --module/u],
      [[file, at, note, module], /add --pick/u],
      [[mark, pick], /--pick needs --file and --at/u],
    ];
    for (const [input, reason] of cases)
      assert.throws(() => readReviewOptions(new Map(input)), reason);
  });
});
