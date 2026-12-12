import assert from "node:assert/strict";
import { test } from "vitest";

import { removeMarkdownReferences } from "./removeMarkdownReferences.ts";

test("removes source notes and keeps identical fenced examples and spacing", () => {
  const source: string = [
    "before",
    "",
    "<!-- @reference authored note -->",
    "",
    "```md",
    "<!-- @reference fenced example -->",
    "```",
    "after",
    "",
  ].join("\n");
  const expected: string = [
    "before",
    "",
    "```md",
    "<!-- @reference fenced example -->",
    "```",
    "after",
    "",
  ].join("\n");
  assert.equal(removeMarkdownReferences(source), expected);
});

test("keeps the surrounding text of a note wherever it stands", () => {
  const note: string = "<!-- @reference note -->";
  const cases: readonly [string, string][] = [
    // Directly under a heading, with no blank line on either side.
    [`# Title\n${note}\nBody\n`, "# Title\nBody\n"],
    // A blank line on one side only stays.
    [`# Title\n\n${note}\nBody\n`, "# Title\n\nBody\n"],
    [`# Title\n${note}\n\nBody\n`, "# Title\n\nBody\n"],
    // The last line, with or without its line break.
    [`Body\n\n${note}`, "Body\n\n"],
    [`Body\n${note}\n`, "Body\n"],
    // CRLF line breaks.
    [`A\r\n\r\n${note}\r\n\r\nB\r\n`, "A\r\n\r\nB\r\n"],
    // A backtick run does not close a tilde fence, so the note stays inside it.
    [`~~~\n\`\`\`\n${note}\n~~~\n`, `~~~\n\`\`\`\n${note}\n~~~\n`],
    // Indented by four spaces, it is no note line.
    [`    ${note}\n`, `    ${note}\n`],
  ];
  for (const [source, expected] of cases)
    assert.equal(removeMarkdownReferences(source), expected);
});
