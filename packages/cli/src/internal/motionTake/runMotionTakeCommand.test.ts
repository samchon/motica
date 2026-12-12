import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { MOTION_TAKE_FORMS } from "./MOTION_TAKE_FORMS";
import { runMotionTakeCommand } from "./runMotionTakeCommand";

describe("runMotionTakeCommand", () => {
  test("refuses arguments outside each mode's grammar before reading any file, naming the first", async () => {
    // The root does not exist, so any argument set that passed the grammar
    // would fail differently, while opening the source.
    const root: string = "Z:/automovie-no-production";
    const save: string = "motion-take save needs <source-module>, <new-artifact> and <output-seconds>.";
    const seconds: (text: string) => string = (text: string): string =>
      `motion-take save <output-seconds> "${text}" must be written like 0, 12 or 12.25.`;
    const entry: (text: string) => string = (text: string): string =>
      `motion-take save [entry] "${text}" must be written like 0 or 3.`;
    const refused: readonly (readonly [readonly string[], string])[] = [
      [[], "motion-take needs one of save, open or branch."],
      [["replay", "film.ts", "take.json"], 'motion-take needs one of save, open or branch, not "replay".'],
      [["save", "film.ts"], save],
      [["save", "film.ts", "take.json"], save],
      [["open", "", "take.json"], "motion-take open needs <source-module> and <artifact>."],
      [["branch", "film.ts"], "motion-take branch needs <branch-source-module> and <new-artifact>."],
      [["save", "film.ts", "take.json", "1e3"], seconds("1e3")],
      [["save", "film.ts", "take.json", "-1"], seconds("-1")],
      [["save", "film.ts", "take.json", ".5"], seconds(".5")],
      [["save", "film.ts", "take.json", "01"], seconds("01")],
      [["save", "film.ts", "take.json", "1.5", "-1"], entry("-1")],
      [["save", "film.ts", "take.json", "1.5", "02"], entry("02")],
      [
        ["save", "film.ts", "take.json", "1.5", "0", "during"],
        'motion-take save [before|after] "during" must be before or after.',
      ],
      [
        ["save", "film.ts", "take.json", "1.5", "0", "after", "extra"],
        'Unexpected argument "extra"; motion-take save takes only <source-module>, <new-artifact>, <output-seconds>, [entry] and [before|after].',
      ],
      [
        ["open", "film.ts", "take.json", "1.5"],
        'Unexpected argument "1.5"; motion-take open takes only <source-module> and <artifact>.',
      ],
      [
        ["branch", "film.ts", "take.json", "1.5"],
        'Unexpected argument "1.5"; motion-take branch takes only <branch-source-module> and <new-artifact>.',
      ],
    ];
    for (const [args, reason] of refused)
      await assert.rejects(runMotionTakeCommand({ root, args }), {
        message: [reason, "Usage:", ...MOTION_TAKE_FORMS].join("\n"),
      });
  });

  test("admits each mode's full grammar and reaches the source", async () => {
    const root: string = "Z:/automovie-no-production";
    const admitted: readonly (readonly string[])[] = [
      ["save", "film.ts", "take.json", "0"],
      ["save", "film.ts", "take.json", "12.25", "3", "before"],
      ["save", "film.ts", "take.json", "1", "0", "after"],
      ["open", "film.ts", "take.json"],
      ["branch", "film.ts", "take.json"],
    ];
    for (const args of admitted)
      await assert.rejects(
        runMotionTakeCommand({ root, args }),
        (error: Error): boolean => {
          // A refusal names its argument before a "Usage:" line.
          assert.doesNotMatch(error.message, /^Usage:$/mu, args.join(" "));
          return true;
        },
      );
  });
});
