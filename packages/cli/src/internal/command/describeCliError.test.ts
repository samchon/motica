import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { describeCliError } from "./describeCliError";

describe("describeCliError", () => {
  test("lists the message and each cause on its own line, ending at the first non-Error value", () => {
    const error: Error = new Error("Render failed", {
      cause: new Error("FFmpeg exited with 1", { cause: "disk full" }),
    });
    assert.equal(
      describeCliError(error),
      "Render failed\n  caused by: FFmpeg exited with 1\n  caused by: disk full\n",
    );
    // A non-Error cause is stringified and ends the chain, even if it has a cause field.
    assert.equal(
      describeCliError(new Error("outer", { cause: { cause: new Error("hidden") } })),
      "outer\n  caused by: [object Object]\n",
    );
  });

  test("stops at a repeated cause", () => {
    const first: Error = new Error("first");
    const second: Error = new Error("second", { cause: first });
    first.cause = second;
    assert.equal(describeCliError(first), "first\n  caused by: second\n");
  });

  test("lists an aggregate's errors under it, each with its own causes", () => {
    const error: AggregateError = new AggregateError(
      [
        new Error("draw failed", { cause: new Error("GPU lost") }),
        new Error("report write failed"),
      ],
      "Render failed",
      { cause: new Error("output folder locked") },
    );
    assert.equal(
      describeCliError(error),
      [
        "Render failed",
        "  error: draw failed",
        "    caused by: GPU lost",
        "  error: report write failed",
        "  caused by: output folder locked",
        "",
      ].join("\n"),
    );
  });

  test("stringifies a thrown non-Error value", () => {
    assert.equal(describeCliError(42), "42\n");
    assert.equal(describeCliError(null), "null\n");
  });
});
