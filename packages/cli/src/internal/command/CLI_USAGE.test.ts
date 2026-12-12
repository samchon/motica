import assert from "node:assert/strict";
import { test } from "vitest";

import { CAPTURE_OPTIONS } from "../capture/CAPTURE_OPTIONS";
import { INSPECT_HOST_OPTIONS } from "../inspect/INSPECT_HOST_OPTIONS";
import { MOTION_TAKE_FORMS } from "../motionTake/MOTION_TAKE_FORMS";
import { CHECK_OPTIONS } from "../production/check/CHECK_OPTIONS";
import { RENDER_DRAFT_OPTIONS } from "../render/RENDER_DRAFT_OPTIONS";
import { RENDER_DRAFT_SWITCHES } from "../render/RENDER_DRAFT_SWITCHES";
import { RENDER_OPTIONS } from "../render/RENDER_OPTIONS";
import { REVIEW_OPTIONS } from "../review/REVIEW_OPTIONS";
import { CLI_USAGE } from "./CLI_USAGE";

test("names every option the capture, inspect, check, render and review commands admit", (): void => {
  const missing: string[] = [
    ...CAPTURE_OPTIONS,
    ...INSPECT_HOST_OPTIONS,
    ...Object.keys(CHECK_OPTIONS),
    ...RENDER_OPTIONS,
    ...RENDER_DRAFT_OPTIONS,
    ...RENDER_DRAFT_SWITCHES,
    ...REVIEW_OPTIONS,
  ].filter(
    (name: string): boolean =>
      new RegExp(`--${name}(?![a-z-])`, "u").test(CLI_USAGE) === false,
  );
  assert.deepEqual(missing, []);
  // The pick options are documented for review, not only for capture.
  assert.match(CLI_USAGE, /^ {2}--pick {10}review/mu);
  assert.match(CLI_USAGE, /^ {2}--props {9}capture --module, inspect, render, review:/mu);
  // Render admits two request keys beside its own options.
  assert.match(CLI_USAGE, /^ {2}automovie render .*--subject .*--passes /mu);
});

test("writes every option each command admits into that command's usage lines", (): void => {
  const lines: string[] = CLI_USAGE.split("\n");
  const block: string[] = lines.slice(lines.indexOf("Usage:") + 1, lines.indexOf("", lines.indexOf("Usage:")));
  // A usage line opens with its command word; a deeper indent continues it.
  const usage: Map<string, string> = new Map();
  let command: string = "";
  for (const line of block) {
    const head: RegExpExecArray | null = /^ {2}(?:npx |pnpm )?automovie (\S+)/u.exec(line);
    if (head !== null) command = head[1]!;
    else assert.match(line, /^ {3,}\S/u, `"${line}" continues no usage line`);
    usage.set(command, `${usage.get(command) ?? ""} ${line}`);
  }
  const tables: readonly (readonly [string, readonly string[]])[] = [
    // Capture reads its --resume switch beside the options that take a value.
    ["capture", [...CAPTURE_OPTIONS, "resume"]],
    ["inspect", INSPECT_HOST_OPTIONS],
    ["check", Object.keys(CHECK_OPTIONS)],
    ["render", [...RENDER_OPTIONS, ...RENDER_DRAFT_OPTIONS, ...RENDER_DRAFT_SWITCHES]],
    ["review", REVIEW_OPTIONS],
  ];
  for (const [name, options] of tables) {
    const text: string = usage.get(name) ?? "";
    assert.deepEqual(
      options.filter((option: string): boolean => new RegExp(`--${option}(?![a-z-])`, "u").test(text) === false),
      [],
      `${name} usage lines`,
    );
  }
});

test("shows each motion-take form the command admits as its own usage line", (): void => {
  const lines: string[] = CLI_USAGE.split("\n");
  for (const form of MOTION_TAKE_FORMS) assert.ok(lines.includes(`  ${form}`), form);
  // No other line offers motion-take arguments the forms do not admit.
  assert.equal(lines.filter((line: string): boolean => line.startsWith("  automovie motion-take ")).length, MOTION_TAKE_FORMS.length);
});

test("describes every option each command admits in its own entry naming the command", (): void => {
  const lines: string[] = CLI_USAGE.split("\n");
  const tables: readonly (readonly [string, readonly string[]])[] = [
    ["capture", CAPTURE_OPTIONS],
    ["inspect", INSPECT_HOST_OPTIONS],
    ["check", Object.keys(CHECK_OPTIONS)],
    ["render", [...RENDER_OPTIONS, ...RENDER_DRAFT_OPTIONS, ...RENDER_DRAFT_SWITCHES]],
    ["review", REVIEW_OPTIONS],
  ];
  for (const [command, names] of tables)
    for (const name of names) {
      // An entry's name stands alone or before its text.
      const start: number = lines.findIndex((line: string): boolean => new RegExp(`^ {2}--${name}(?: |$)`, "u").test(line));
      assert.notEqual(start, -1, `--${name} has no entry`);
      // An entry runs to the next line that does not continue its indented text.
      const next: number = lines.findIndex((line: string, index: number): boolean => index > start && /^ {0,2}\S/u.test(line));
      const entry: string = lines.slice(start, next === -1 ? lines.length : next).join(" ");
      // The command heads its part of the entry: `review:`, `capture, render:`, `capture --retained:`.
      assert.match(entry, new RegExp(`\\b${command}(?:[:,]| --)`, "u"), `--${name} names no ${command}`);
    }
});
