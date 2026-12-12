import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieComposition, IAutoMovieMotionHumanPerformance } from "@automovie/interface";

import { continuationCompile } from "./continuationCompile";

/** One action of `ann`. */
function intent(capability: string): IAutoMovieComposition {
  return { type: "intent", intent: { subject: "ann", capability } };
}

/** A performance input of the composition; no performer is read before a refusal. */
function input(composition: IAutoMovieComposition): IAutoMovieMotionHumanPerformance.IInput {
  return { seed: "unit", performers: [], composition };
}

/** A walk then a wave. */
const SOURCE: IAutoMovieComposition = {
  type: "sequence",
  parts: [intent("walk"), intent("wave")],
};

test("refuses a source that is no sequence or a split that keeps no head or no tail", () => {
  for (const [composition, retained] of [
    [intent("walk"), 1],
    [SOURCE, 0],
    [SOURCE, 2],
    [SOURCE, 3],
  ] as const) {
    const result = continuationCompile(input(composition), 0, retained, intent("bow"));
    assert.ok(!result.success && result.value === null, `${composition.type} keeping ${retained}`);
    assert.equal(result.errors[0]?.path, "retainedParts");
    assert.equal(result.errors[0]?.value, retained);
    assert.equal(result.errors[0]?.reason, "choose complete leading groups of a source sequence with an existing tail");
  }
});

test("refuses a negative source second", () => {
  const result = continuationCompile(input(SOURCE), -0.5, 1, intent("bow"));
  assert.ok(!result.success && result.value === null);
  assert.equal(result.errors[0]?.value, -0.5);
  assert.equal(result.errors[0]?.reason, "the source second must be nonnegative");
});

test("refuses a retained head or a replacement that places no action", () => {
  const empty: IAutoMovieComposition = { type: "sequence", parts: [] };
  const noHead = continuationCompile(
    input({ type: "sequence", parts: [empty, intent("wave")] }), 0, 1, intent("bow"),
  );
  const noSuffix = continuationCompile(input(SOURCE), 0, 1, empty);
  assert.ok(!noHead.success && !noSuffix.success);
  for (const result of [noHead, noSuffix]) {
    assert.ok(!result.success && result.value === null);
    assert.equal(result.errors[0]?.reason, "the retained groups and replacement must both place actions");
  }
  assert.deepEqual(noHead.errors[0]?.value, { retained: 0, replacing: 1 });
  assert.deepEqual(noSuffix.errors[0]?.value, { retained: 1, replacing: 0 });
});
