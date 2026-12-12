import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { span } from "./span";
import { createHumanMotionAbort, type HumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

describe("span", () => {
  // A reach refusal of a 0.4 s duration that needs at least 0.75 s.
  function short(
    props: Partial<Parameters<typeof createHumanMotionAbort>[0]> = {},
  ): HumanMotionAbort {
    return createHumanMotionAbort({
      kind: "reach",
      axis: "duration",
      value: 0.4,
      feasible: { kind: "range", minimum: 0.75, maximum: null, unit: "s" },
      reason: "the hand cannot arrive in time",
      fix: "give the action more time",
      ...props,
    });
  }

  test("reads the duration a too-short action had and the one it needs", () => {
    assert.deepEqual(span(short()), { group: undefined, had: 0.4, needs: 0.75 });
    assert.deepEqual(span(short({ group: 2 })), { group: 2, had: 0.4, needs: 0.75 });
  });

  test("reads no span from any other failure", () => {
    assert.equal(span(undefined), undefined);
    assert.equal(span(short({ kind: "parameter" })), undefined);
    assert.equal(span(short({ axis: "distance" })), undefined);
    assert.equal(span(short({ feasible: null })), undefined);
    assert.equal(
      span(short({ feasible: { kind: "alternatives", values: ["0.75"] } })),
      undefined,
    );
    assert.equal(
      span(short({ feasible: { kind: "range", minimum: 0.75, maximum: null, unit: "m" } })),
      undefined,
    );
    assert.equal(
      span(short({ feasible: { kind: "range", minimum: null, maximum: 2, unit: "s" } })),
      undefined,
    );
    assert.equal(span(short({ value: "short" })), undefined);
    assert.equal(span(short({ value: 0 })), undefined);
  });
});
