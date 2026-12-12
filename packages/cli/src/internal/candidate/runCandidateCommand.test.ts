import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { IAutoMovieCliCandidateRate } from "../../candidate/IAutoMovieCliCandidateRate";
import type { IAutoMovieCliCandidateRecord } from "../../candidate/IAutoMovieCliCandidateRecord";
import { runCandidateCommand } from "./runCandidateCommand";

describe("runCandidateCommand", () => {
  const RECORD: string = "docs/acceptance/first.candidate.json";
  /** SHA-256 of the three bytes "abc" (FIPS 180-2, appendix B.1). */
  const ABC: string =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const PRESENT: readonly string[] = [
    "present", "--output", "first", "--file", "film.mp4",
    "--mode", "playback", "--scope", "whole", "--decision", "presented",
  ];

  async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
    const root: string = await fs.mkdtemp(
      path.join(os.tmpdir(), "automovie-candidate-run-"),
    );
    try {
      await run(root);
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  test("records intake and presentation in the output's ledger and reports each outcome", async () => {
    await withRoot(async (root: string): Promise<void> => {
      assert.deepEqual(
        JSON.parse(
          await runCandidateCommand({
            root,
            args: [
              "open", "--output", "first",
              "--commission", "direct-film", "--production", "independent",
            ],
            now: "2026-03-01T09:00:00Z",
          }),
        ),
        { record: RECORD, outcome: "no-candidate" },
      );
      await fs.writeFile(path.join(root, "film.mp4"), "abc");
      assert.deepEqual(
        JSON.parse(
          await runCandidateCommand({
            root,
            args: PRESENT,
            now: "2026-03-01T10:00:00Z",
          }),
        ),
        { record: RECORD, outcome: "pending" },
      );
      const stored: string = await fs.readFile(path.join(root, RECORD), "utf8");
      assert.ok(stored.endsWith("}\n"));
      const expected: IAutoMovieCliCandidateRecord = {
        output: "first",
        commission: "direct-film",
        production: "independent",
        openedAt: "2026-03-01T09:00:00Z",
        candidate: {
          subject: "first",
          file: "film.mp4",
          sha256: ABC,
          revision: null,
          presentedAt: "2026-03-01T10:00:00Z",
          observed: { mode: "playback", scope: "whole" },
          decision: "presented",
          unresolved: [],
          cost: null,
        },
        requests: [],
        reviewedAt: null,
      };
      assert.deepEqual(JSON.parse(stored), expected);
    });
  });

  test("leaves the ledger unchanged when a step is refused", async () => {
    await withRoot(async (root: string): Promise<void> => {
      await fs.writeFile(path.join(root, "film.mp4"), "abc");
      await assert.rejects(
        runCandidateCommand({ root, args: PRESENT, now: "2026-03-01T10:00:00Z" }),
        /at intake first/u,
      );
      await assert.rejects(fs.access(path.join(root, RECORD)));
      await runCandidateCommand({
        root,
        args: [
          "open", "--output", "first",
          "--commission", "motion-hint", "--production", "independent",
        ],
        now: "2026-03-01T09:00:00Z",
      });
      const opened: string = await fs.readFile(path.join(root, RECORD), "utf8");
      await assert.rejects(
        runCandidateCommand({ root, args: PRESENT, now: "2026-03-01T08:00:00Z" }),
        /precedes intake/u,
      );
      assert.equal(await fs.readFile(path.join(root, RECORD), "utf8"), opened);
    });
  });

  test("rates the named records without writing a ledger", async () => {
    await withRoot(async (root: string): Promise<void> => {
      const record: IAutoMovieCliCandidateRecord = {
        output: "first",
        commission: "motion-hint",
        production: "independent",
        openedAt: "2026-03-01T09:00:00Z",
        candidate: null,
        requests: [],
        reviewedAt: null,
      };
      await fs.writeFile(path.join(root, "first.json"), JSON.stringify(record));
      const rates: IAutoMovieCliCandidateRate[] = JSON.parse(
        await runCandidateCommand({ root, args: ["rate", "first.json"] }),
      );
      assert.deepEqual(
        rates.map((rate: IAutoMovieCliCandidateRate) => [
          rate.production, rate.commission, rate.records, rate.outcomes["no-candidate"],
        ]),
        [["independent", "motion-hint", 1, 1]],
      );
      await assert.rejects(fs.access(path.join(root, "docs")));
    });
  });

  test("names the record that is not JSON among those it rates", async () => {
    await withRoot(async (root: string): Promise<void> => {
      await fs.writeFile(path.join(root, "first.json"), "{}");
      await fs.writeFile(path.join(root, "second.json"), '{ "output": ');
      await assert.rejects(
        runCandidateCommand({ root, args: ["rate", "first.json", "second.json"] }),
        (error: unknown): boolean =>
          error instanceof Error &&
          error.message === "second.json is not JSON" &&
          error.cause instanceof SyntaxError,
      );
    });
  });
});
