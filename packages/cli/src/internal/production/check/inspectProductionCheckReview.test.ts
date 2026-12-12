import type {
  IAutoMovieProductionCheck,
  IAutoMovieProductionCheckReview,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { inspectProductionCheckReview } from "./inspectProductionCheckReview";

describe("inspectProductionCheckReview", () => {
  const check: IAutoMovieProductionCheckReview = {
    id: "hold",
    title: "Watch the second hold",
    scope: "second occurrence, frames 0–1",
    kind: "review",
    subject: "walk",
    file: "film.mp4",
    observation: "review.json",
    viewed: "playback",
    occurrence: { entry: 1, shot: "hold" },
    frames: { fromFrame: 0, endFrame: 2 },
  };
  const still: IAutoMovieProductionCheckReview = {
    ...check,
    title: "Inspect the still of the hold",
    scope: "second occurrence, frame 1",
    viewed: "still",
    frames: { fromFrame: 1, endFrame: 2 },
  };
  // Two frames per second: frame 1 starts at half a second.
  const observed = {
    firstFrame: 0,
    endFrame: 2,
    frameCount: 4,
    start: { ticks: 0, timeBase: [1, 2] },
    end: { ticks: 2, timeBase: [1, 2] },
  };
  const accepted = {
    version: 1,
    subject: "walk",
    file: "film.mp4",
    sha256: createHash("sha256").update("film").digest("hex"),
    note: "The intended pause holds.",
    reviewer: "Director",
    decision: "accepted",
    viewed: "playback",
    requested: { from: 0, to: 1 },
    observed,
    unavailable: null,
    cut: { success: true, entry: 1, shot: "hold" },
    previous: null,
  };
  const frame = {
    ...accepted,
    viewed: "still",
    requested: { from: 0.75, to: null },
    observed: { ...observed, firstFrame: 1, start: { ticks: 1, timeBase: [1, 2] } },
  };

  async function withFilm(
    run: (
      inspect: (
        receipt: unknown,
        selected?: IAutoMovieProductionCheckReview,
      ) => Promise<Pick<IAutoMovieProductionCheck.IResult, "state" | "message" | "evidence">>,
      root: string,
    ) => Promise<void>,
  ): Promise<void> {
    const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-check-review-"));
    try {
      await fs.writeFile(path.join(root, "film.mp4"), "film");
      await run(async (receipt, selected = check) => {
        await fs.writeFile(
          path.join(root, selected.observation),
          typeof receipt === "string" ? receipt : JSON.stringify(receipt),
        );
        return inspectProductionCheckReview(selected, root, async (file: string) =>
          createHash("sha256").update(await fs.readFile(file)).digest("hex"),
        );
      }, root);
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  test("leaves a locator, a still and a partial playback pending for a requested playback", async () => {
    await withFilm(async (inspect) => {
      const states: string[] = [];
      for (const receipt of [
        { ...accepted, reviewer: null, decision: null, viewed: null },
        frame,
        { ...accepted, requested: { from: 0.1, to: 0.9 } },
      ])
        states.push((await inspect(receipt)).state);
      assert.deepEqual(states, ["awaiting-review", "awaiting-review", "awaiting-review"]);
    });
  });

  test("passes a named acceptance of the exact occurrence, interval, path and bytes only", async () => {
    await withFilm(async (inspect, root) => {
      const passed = await inspect(accepted);
      assert.deepEqual(passed, {
        state: "passed",
        message: "Recorded playback accepted by Director. The intended pause holds.",
        evidence: "review.json",
      });
      if (process.platform === "win32")
        assert.equal((await inspect(accepted, { ...check, file: "Film.MP4" })).state, "passed");
      await fs.copyFile(path.join(root, "film.mp4"), path.join(root, "other.mp4"));
      assert.equal((await inspect(accepted, { ...check, file: "other.mp4" })).state, "awaiting-review");
      assert.equal(
        (await inspect({ ...accepted, cut: { success: true, entry: 0, shot: "hold" } })).state,
        "awaiting-review",
      );
      assert.equal(
        (await inspect(accepted, { ...check, frames: { fromFrame: 1, endFrame: 3 } })).state,
        "awaiting-review",
      );
      await fs.writeFile(path.join(root, "film.mp4"), "replacement film");
      assert.deepEqual(await inspect(accepted), {
        state: "stale",
        message: "The reviewer observed earlier bytes at this path.",
        evidence: "review.json",
      });
    });
  });

  test("certifies one frame from a still decision and no frame from a damaged or multi-frame one", async () => {
    await withFilm(async (inspect) => {
      assert.equal((await inspect(frame, still)).state, "passed");
      assert.deepEqual(
        [(await inspect({ ...accepted, viewed: "still" }, still)).state, (await inspect("{", still)).state],
        ["unobserved", "unobserved"],
      );
      assert.deepEqual(await inspect("{", still), {
        state: "unobserved",
        message: "Invalid file review JSON. Select a valid still receipt for frame 1.",
        evidence: "review.json",
      });
      assert.equal(
        (await inspect(accepted, still)).message,
        "Record still and a named decision for the current video over frame 1.",
      );
    });
  });

  test("keeps an acceptance beside a separate repair decision for the same movie", async () => {
    await withFilm(async (inspect) => {
      const repair: IAutoMovieProductionCheckReview = { ...check, observation: "repair.json" };
      const failed = await inspect(
        { ...accepted, decision: "needs-repair", note: "The hold shows a prop jump." },
        repair,
      );
      assert.deepEqual(failed, {
        state: "failed",
        message: "Recorded playback needs-repair by Director. The hold shows a prop jump.",
        evidence: "repair.json",
      });
      const earlier = await inspect(accepted);
      assert.deepEqual([earlier.state, earlier.evidence], ["passed", "review.json"]);
    });
  });

  test("asks for a missing receipt and a missing movie, and refuses an empty interval", async () => {
    const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-check-review-"));
    try {
      const hash = async (): Promise<string> => {
        throw Object.assign(new Error("missing"), { code: "ENOENT" });
      };
      assert.deepEqual(await inspectProductionCheckReview(check, root, hash), {
        state: "awaiting-review",
        message: "Record playback review of frames 0–1.",
        evidence: "review.json",
      });
      assert.equal(
        (await inspectProductionCheckReview(still, root, hash)).message,
        "Record still review of frame 1.",
      );
      await fs.writeFile(path.join(root, "review.json"), JSON.stringify(accepted));
      assert.deepEqual(await inspectProductionCheckReview(check, root, hash), {
        state: "unobserved",
        message: "Restore or render film.mp4 before requesting review.",
        evidence: "review.json",
      });
      await assert.rejects(
        inspectProductionCheckReview({ ...check, frames: { fromFrame: 2, endFrame: 2 } }, root, hash),
        /nonempty zero-based frame interval/u,
      );
    } finally {
      await fs.rm(root, { recursive: true });
    }
  });
});
