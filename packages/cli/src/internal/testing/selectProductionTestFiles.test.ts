import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { selectProductionTestFiles } from "./selectProductionTestFiles";

describe("selectProductionTestFiles", () => {
  const walk: string = "test_walk.ts";
  const turn: string = "test_turn.ts";
  const lift: string = "test_lift.ts";
  const names: readonly string[] = [walk, turn, lift];

  test("unions includes before exclusion and deduplicates names in discovery order", () => {
    const cases: readonly [
      readonly string[],
      readonly string[],
      readonly string[],
    ][] = [
      [[], names, [walk, turn, lift]],
      [
        ["--include=lift", "--include", "walk", "turn", "--exclude", "turn"],
        names,
        [walk, lift],
      ],
      [["--exclude=lift"], names, [walk, turn]],
      [["--include=walk"], [walk, walk], [walk]],
    ];
    for (const [args, available, expected] of cases)
      assert.deepEqual([...selectProductionTestFiles(args, available)], expected);
    assert.deepEqual(names, [walk, turn, lift]);
  });

  test("distinguishes malformed selections, unknown terms and an empty result", () => {
    const cases: readonly [readonly string[], RegExp][] = [
      [["--unknown"], /^Unexpected argument "--unknown"; automovie test takes only --include <term\.\.\.> and --exclude <term\.\.\.>\.$/u],
      [["walk"], /^Unexpected argument "walk"; automovie test takes only --include <term\.\.\.> and --exclude <term\.\.\.>\.$/u],
      [["--include"], /at least one nonblank term/u],
      [["--exclude"], /at least one nonblank term/u],
      [["--include="], /requires a nonblank term/u],
      [["--include", " "], /requires a nonblank term/u],
      [["--include=-walk"], /requires a nonblank term/u],
      [["--include", "--exclude=lift"], /at least one nonblank term/u],
      [["--include=missing"], /matched no test/u],
      [["--exclude=missing"], /matched no test/u],
      [["--include=walk", "--exclude=walk"], /selection matched nothing/u],
    ];
    for (const [args, reason] of cases)
      assert.throws(() => selectProductionTestFiles(args, names), {
        message: reason,
      });
    assert.throws(
      () => selectProductionTestFiles([], []),
      /selection matched nothing/u,
    );
  });

  test("preserves case-sensitive discovery order and returns an independent selection", () => {
    const available: readonly string[] = [
      "test_walk_fast.ts", "test_WALK.ts", "test_walk_slow.ts",
    ];
    const selected: Set<string> = selectProductionTestFiles(
      ["--include=walk"],
      available,
    );
    assert.deepEqual([...selected], ["test_walk_fast.ts", "test_walk_slow.ts"]);
    selected.delete("test_walk_fast.ts");
    assert.deepEqual(
      [...selectProductionTestFiles(["--include=walk"], available)],
      ["test_walk_fast.ts", "test_walk_slow.ts"],
    );
    assert.deepEqual(available, [
      "test_walk_fast.ts", "test_WALK.ts", "test_walk_slow.ts",
    ]);
  });
});
