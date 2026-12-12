import assert from "node:assert/strict";
import { test } from "vitest";

import { readCandidateCommand } from "./readCandidateCommand";

const NOW: string = "2026-05-20T10:15:30.000Z";
const PRESENT: readonly string[] = [
  "present",
  "--output", "harbor--s01",
  "--mode", "playback",
  "--scope", "opening twenty seconds",
  "--decision", "accept",
];

test("candidate intake keeps the injected time and each repeated observation", () => {
  assert.deepEqual(
    readCandidateCommand(
      [
        ...PRESENT,
        "--file", "media/first.mp4",
        "--unresolved", "color",
        "--unresolved", "levels",
        "--cost", "0.25",
        "--cost-unit", "tokens",
      ],
      NOW,
    ),
    {
      type: "present",
      output: "harbor--s01",
      source: { type: "file", file: "media/first.mp4" },
      observed: { mode: "playback", scope: "opening twenty seconds" },
      decision: "accept",
      unresolved: ["color", "levels"],
      cost: { amount: 0.25, unit: "tokens" },
      at: NOW,
    },
  );
});

test("candidate presentation refuses ambiguous source and incomplete cost input", () => {
  const cases: readonly [readonly string[], RegExp][] = [
    [[], /--report or --file/u],
    [["--file", "a", "--report", "b"], /--report or --file/u],
    [["--file", "a", "--cost", "2"], /--cost and --cost-unit together/u],
    [
      ["--file", "a", "--cost=-2", "--cost-unit", "USD"],
      /--cost must be a nonnegative decimal/u,
    ],
  ];
  for (const [tokens, reason] of cases)
    assert.throws(() => readCandidateCommand([...PRESENT, ...tokens], NOW), reason);
});

test("candidate run alone names its operations before its usage", () => {
  assert.throws(
    () => readCandidateCommand([], NOW),
    {
      message: /^candidate needs one of open, present, request, complete or rate\.\nUsage:\ncandidate open /u,
    },
  );
  assert.throws(
    () => readCandidateCommand(["publish"], NOW),
    { message: /^Unknown command: publish\nUsage:\n/u },
  );
});
