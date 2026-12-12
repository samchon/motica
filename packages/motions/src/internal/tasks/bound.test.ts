import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { INSTANTS } from "./INSTANTS";
import { bound } from "./bound";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

describe("bound", () => {
  test("bounds an unbounded balance by the fallback instant", () => {
    assert.equal(bound(undefined, "strokeStart", "balance.from"), "strokeStart");
  });

  test("bounds a balance by one of the wipe's own events", () => {
    for (const event of INSTANTS)
      assert.equal(bound({ event }, "strokeStart", "balance.from"), event);
    assert.equal(bound({ event: "relax", index: 0 }, "strokeEnd", "balance.to"), "relax");
  });

  test("refuses another action's event, a repeat or an unknown event", () => {
    function refuses(reason: string): (error: unknown) => boolean {
      return (error: unknown): boolean =>
        isHumanMotionAbort(error) &&
        error.kind === "parameter" &&
        error.axis === "balance.to" &&
        error.reason === reason &&
        JSON.stringify(error.feasible) ===
          JSON.stringify({ kind: "alternatives", values: [...INSTANTS] });
    }
    assert.throws(
      () => bound({ of: "walk", event: "end" }, "strokeEnd", "balance.to"),
      refuses("a wipe's balance is bounded by its own events, and walk's end is not one"),
    );
    assert.throws(
      () => bound({ event: "end", index: 1 }, "strokeEnd", "balance.to"),
      refuses("a wipe's balance is bounded by its own events, and end is not one"),
    );
    assert.throws(
      () => bound({ event: "contact" }, "strokeEnd", "balance.to"),
      refuses("a wipe's balance is bounded by its own events, and contact is not one"),
    );
  });
});
