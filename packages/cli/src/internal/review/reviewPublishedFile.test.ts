import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureDrawing,
  IAutoMovieCapturePlan,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickPoint,
} from "@automovie/interface";
import {
  AutoMovieRenderCapture,
  AutoMovieRenderCaptureFolder,
} from "@automovie/render";
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { AutoMovieCliFile } from "../../file/AutoMovieCliFile";
import { AutoMovieCliReview } from "../../review/AutoMovieCliReview";
import type { AutoMovieCliReviewTypes } from "../../review/AutoMovieCliReviewTypes";
import type { IAutoMovieCliReviewObservation } from "../../review/IAutoMovieCliReviewObservation";
import { reviewPublishedFile } from "./reviewPublishedFile";

describe("reviewPublishedFile", () => {
  /** One native frame of the 24000/1001 grid, in seconds. */
  const frame: number = 1001 / 24_000;
  /** A report whose audit witnessed six frames, cut as repeat, middle, repeat. */
  function publication(digest: string) {
    return {
      subject: "scene",
      video: "film.mp4",
      status: "published",
      source: { sha256: digest },
      delivery: {
        source: { sha256: digest },
        passed: true,
        expected: { frameCount: 6, frameRate: [24_000, 1001] },
        streams: {
          video: {
            success: true,
            continuous: true,
            start: { ticks: 0, timeBase: [1, 24_000] },
            end: { ticks: 6006, timeBase: [1, 24_000] },
          },
        },
      },
      cut: [
        { entry: 0, shot: "repeat", start: 0, played: 2 * frame, liveFrames: [0, 2] },
        { entry: 1, shot: "middle", start: 2 * frame, played: 2 * frame, liveFrames: [2, 4] },
        { entry: 2, shot: "repeat", start: 4 * frame, played: 2 * frame, liveFrames: [4, 6] },
      ] as unknown[],
    };
  }
  const before: [string, string][] = [
    ["file", "film.mp4"],
    ["at", "0.18"],
    ["note", "The second repeat lands early"],
    ["out", "before"],
  ];

  interface IFixture {
    root: string;
    /** Write the film and a report bound to its bytes; returns the report to edit. */
    publish: (bytes: string) => Promise<ReturnType<typeof publication>>;
    writeReport: (report: unknown) => Promise<void>;
    review: (
      pairs: [string, string][],
      capture?: AutoMovieCliReviewTypes.ReviewFileProps["capture"],
    ) => Promise<IAutoMovieCliReviewObservation>;
  }

  async function withFilm(run: (fixture: IFixture) => Promise<void>): Promise<void> {
    const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-review-"));
    const writeReport = (report: unknown): Promise<void> =>
      fs.writeFile(path.join(root, "render-report.json"), JSON.stringify(report));
    try {
      await run({
        root,
        writeReport,
        publish: async (bytes: string) => {
          await fs.writeFile(path.join(root, "film.mp4"), bytes);
          const report = publication(await AutoMovieCliFile.hash(path.join(root, "film.mp4")));
          await writeReport(report);
          return report;
        },
        review: (pairs, capture) => {
          const options: AutoMovieCliReviewTypes.Options = AutoMovieCliReview.readOptions(new Map(pairs));
          assert.ok(options.type !== "inspector");
          return reviewPublishedFile({ options, root, env: {}, ...(capture === undefined ? {} : { capture }) });
        },
      });
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  test("records the decoded frame and second cut occurrence of a point apart from the requested time", async () => {
    await withFilm(async ({ root, publish, review }) => {
      await publish("original");
      const first: IAutoMovieCliReviewObservation = await review(before);
      assert.deepEqual(first.requested, { from: 0.18, to: null });
      // 0.18 s falls in frame 4, which starts at 4004 ticks of 1/24000.
      assert.deepEqual(first.observed, {
        firstFrame: 4,
        endFrame: 5,
        frameCount: 6,
        start: { ticks: 4004, timeBase: [1, 24_000] },
        end: { ticks: 5005, timeBase: [1, 24_000] },
      });
      assert.deepEqual(first.cut, { success: true, entry: 2, shot: "repeat" });
      if (process.platform === "win32") {
        const alias: IAutoMovieCliReviewObservation = await review([
          ["file", "Film.MP4"],
          ["at", "0.18"],
          ["note", "Open the same publication with different casing"],
          ["out", "case-alias"],
        ]);
        assert.deepEqual(alias.observed, first.observed);
      }
      await fs.copyFile(path.join(root, "film.mp4"), path.join(root, "other.mp4"));
      await assert.rejects(
        review([
          ["file", "other.mp4"],
          ["at", "0.18"],
          ["note", "A different path for the same bytes"],
          ["out", "copy"],
        ]),
      );
      const still: IAutoMovieCliReviewObservation = await review([
        ...before.filter(([key]): boolean => key !== "out"),
        ["out", "still"],
        ["reviewer", "Director"],
        ["decision", "accepted"],
        ["viewed", "still"],
      ]);
      assert.deepEqual([still.viewed, still.requested, still.observed], ["still", first.requested, first.observed]);
    });
  });

  test("rebinds a mark to an explicit retake range of new bytes and keeps the original receipt", async () => {
    await withFilm(async ({ root, publish, writeReport, review }) => {
      await publish("original");
      const first: IAutoMovieCliReviewObservation = await review(before);
      const saved: string = await fs.readFile(path.join(root, "before", "review.json"), "utf8");

      const retake = await publish("retake");
      await assert.rejects(review([["mark", "before/review.json"]]));
      await writeReport({ ...retake, cut: [{ ...(retake.cut[0] as object), shot: "replacement", liveFrames: [0, 6] }] });
      await assert.rejects(
        review([["mark", "before/review.json"]]),
        (error: Error): boolean =>
          error.message.includes(
            "Original film.mp4, requested 0.18 s. Frame 4, PTS 4004–5005 at 1/24000 s per tick.",
          ) &&
          error.message.includes("Shot repeat is absent from the replacement cut"),
      );
      retake.cut = [
        { entry: 0, shot: "new", start: 0, played: frame, liveFrames: [0, 1] },
        { entry: 1, shot: "repeat", start: frame, played: 2 * frame, liveFrames: [1, 3] },
        { entry: 2, shot: "middle", start: 3 * frame, played: 2 * frame, liveFrames: [3, 5] },
        { entry: 3, shot: "repeat", start: 5 * frame, played: frame, liveFrames: [5, 6] },
      ];
      await writeReport(retake);
      const rebound: IAutoMovieCliReviewObservation = await review([
        ["mark", "before/review.json"],
        ["file", "film.mp4"],
        ["from", "0.22"],
        ["to", "0.24"],
        ["reviewer", "Director"],
        ["viewed", "playback"],
        ["decision", "accepted"],
        ["out", "retake"],
      ]);
      assert.deepEqual(
        [rebound.cut, rebound.observed?.firstFrame, rebound.previous, rebound.note, rebound.decision, rebound.reviewer, rebound.viewed],
        [{ success: true, entry: 3, shot: "repeat" }, 5, "before/review.json", first.note, "accepted", "Director", "playback"],
      );
      assert.equal(await fs.readFile(path.join(root, "before", "review.json"), "utf8"), saved);
    });
  });

  test("refuses a blocked publication and keeps unresolved cut or timing visible without guessing", async () => {
    await withFilm(async ({ publish, writeReport, review }) => {
      const report = await publish("original");
      await writeReport({ ...report, status: "blocked" });
      await assert.rejects(review([...before.filter(([key]): boolean => key !== "out"), ["out", "blocked"]]));
      await writeReport(report);
      // Frames 1 and 2 belong to entries 0 and 1.
      const crossing: IAutoMovieCliReviewObservation = await review([
        ["file", "film.mp4"],
        ["from", "0.06"],
        ["to", "0.1"],
        ["note", "Inspect the cut"],
        ["out", "crossing"],
      ]);
      assert.equal(crossing.cut.success ? "resolved" : crossing.cut.type, "ambiguous");
      await writeReport({ ...report, cut: [] });
      const noCut: IAutoMovieCliReviewObservation = await review([...before.filter(([key]): boolean => key !== "out"), ["out", "no-cut"]]);
      assert.deepEqual([noCut.observed?.firstFrame, noCut.cut.success ? "resolved" : noCut.cut.type], [4, "unavailable"]);
      await writeReport({ ...report, delivery: null });
      const noTiming: IAutoMovieCliReviewObservation = await review([...before.filter(([key]): boolean => key !== "out"), ["out", "no-timing"]]);
      assert.deepEqual([noTiming.observed, noTiming.cut.success ? "resolved" : noTiming.cut.type], [null, "unavailable"]);
      assert.notEqual(noTiming.unavailable, null);
    });
  });

  test("draws one film cell at the first observed frame for a pick and binds its record to the receipt", async () => {
    await withFilm(async ({ root, publish, review }) => {
      await publish("picked");
      // Points left of centre hit the actor until it moves; the others hit the floor.
      const stage = { moved: false };
      const drawn: string[][] = [];
      const capture: NonNullable<AutoMovieCliReviewTypes.ReviewFileProps["capture"]> = async (args) => {
        drawn.push([...args]);
        const values: Map<string, string> = AutoMovieRenderCapture.readArguments(args);
        const out: string = values.get("out")!;
        for (const key of ["out", "module", "props"]) values.delete(key);
        const planned = AutoMovieRenderCapture.plan({
          request: AutoMovieRenderCapture.parsePlanRequest(values),
          subject: { name: "scene", durationSeconds: 1, fps: 24, width: 4, height: 2, views: [], drawables: [], marks: [] },
          cuts: [],
        });
        assert.ok(planned.success, JSON.stringify(planned));
        const plan: IAutoMovieCapturePlan = planned.value;
        const captured = await AutoMovieRenderCapture.run({
          plan,
          draw: async (cell: IAutoMovieCaptureCell): Promise<IAutoMovieCaptureDrawing> => ({
            picture: { width: 4, height: 2, pixels: new Uint8ClampedArray(4 * 2 * 4).fill(255) },
            labels: [],
            picks: cell.request.pick.map(
              (point: IAutoMovieInspectionPickPoint): IAutoMovieInspectionPick => ({
                point,
                hits:
                  point.u < 0.5 && stage.moved
                    ? []
                    : [
                        {
                          path: point.u < 0.5 ? "actor/body" : "floor",
                          node: point.u < 0.5 ? "actor" : "floor",
                          bone: point.u < 0.5 ? { name: "hand", weight: 1 } : null,
                          material: null,
                          materialType: "MeshBasicMaterial",
                          opaque: true,
                          depth: 5,
                          point: { x: 0, y: 0, z: 0 },
                        },
                      ],
                skipped: [],
              }),
            ),
          }),
          folder: await AutoMovieRenderCaptureFolder.open({ storage: fs, root: out, round: null, compare: null }),
          revision: "r",
          match: "cell",
        });
        assert.ok(captured.success, JSON.stringify(captured));
        const file: string = path.join(out, "record.json");
        return { file, text: await fs.readFile(file, "utf8") };
      };
      const points: string = "0.25:0.5,0.75:0.9";
      const marked: IAutoMovieCliReviewObservation = await review(
        [
          ["file", "film.mp4"],
          ["at", "0.18"],
          ["note", "The cup goes through her hand"],
          ["pick", points],
          ["module", "src/subjects.ts"],
          ["out", "picked"],
        ],
        capture,
      );
      const seconds: number = 4004 / 24_000;
      assert.deepEqual(drawn, [
        [
          "--module", "src/subjects.ts",
          "--out", path.join(root, "picked", "pick"),
          "--subject", "scene",
          "--at", String(seconds),
          "--views", "film",
          "--pick", points,
        ],
      ]);
      assert.deepEqual(
        [
          marked.picks?.source,
          marked.picks?.seconds,
          marked.picks?.points,
          marked.picks?.record,
          marked.picks?.results.map((result) => result.hits.map((hit) => [hit.path, hit.node, hit.bone?.name ?? null])),
        ],
        [
          "current-source",
          seconds,
          [{ u: 0.25, v: 0.5 }, { u: 0.75, v: 0.9 }],
          "picked/pick/record.json",
          [[["actor/body", "actor", "hand"]], [["floor", "floor", null]]],
        ],
      );
      assert.equal(marked.picks?.sha256, await AutoMovieCliFile.hash(path.join(root, "picked", "pick", "record.json")));
      assert.deepEqual(
        AutoMovieCliReview.readObservation(JSON.parse(await fs.readFile(path.join(root, "picked", "review.json"), "utf8"))),
        marked,
      );

      await assert.rejects(
        review(
          [
            ["file", "film.mp4"],
            ["at", "0.18"],
            ["note", "Off the picture"],
            ["pick", "1.2:0.5"],
            ["module", "src/subjects.ts"],
            ["out", "outside"],
          ],
          capture,
        ),
      );
      await assert.rejects(fs.stat(path.join(root, "outside", "review.json")), { code: "ENOENT" });

      const plain: IAutoMovieCliReviewObservation = await review(
        [...before.filter(([key]): boolean => key !== "out"), ["out", "plain"]],
        capture,
      );
      assert.deepEqual(
        Object.keys(JSON.parse(await fs.readFile(path.join(root, "plain", "review.json"), "utf8"))),
        ["version", "subject", "file", "sha256", "note", "reviewer", "decision", "viewed", "requested", "observed", "unavailable", "cut", "previous"],
      );
      assert.deepEqual([plain.picks, drawn.length], [undefined, 2]);

      // The pick record's own request, replayed as capture tokens, reproduces the receipt's picks.
      const recorded: { request: [string, string][] } = JSON.parse(
        await fs.readFile(path.join(root, "picked", "pick", "record.json"), "utf8"),
      );
      const again = await capture([
        "--out",
        path.join(root, "reproduced"),
        ...recorded.request.flatMap(([key, value]: [string, string]): string[] => [`--${key}`, value]),
      ]);
      assert.deepEqual(JSON.parse(again.text).rows[0].picks, marked.picks?.results);

      // A rebind to a re-rendered file picks the earlier points again.
      await publish("picked again");
      stage.moved = true;
      const repicked: IAutoMovieCliReviewObservation = await review(
        [
          ["mark", "picked/review.json"],
          ["file", "film.mp4"],
          ["at", "0.18"],
          ["out", "repicked"],
        ],
        capture,
      );
      assert.deepEqual(
        [repicked.picks?.points, repicked.picks?.module, repicked.picks?.record, repicked.picks?.results.map((result) => result.hits.map((hit) => hit.path))],
        [marked.picks?.points, "src/subjects.ts", "repicked/pick/record.json", [[], ["floor"]]],
      );
    });
  });
});
