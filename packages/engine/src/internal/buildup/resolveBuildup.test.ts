import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieBuildup,
  IAutoMovieBuildupState,
} from "@automovie/interface";


import { resolveBuildup } from "./resolveBuildup";

/** A set dressed in three stages, with a part standing before and one leaving. */
const DRESSING: IAutoMovieBuildup = {
  stages: [
    { id: "floor", label: "floor" },
    { id: "large", label: "large furniture" },
    { id: "props", label: "props" },
  ],
  parts: [
    { pattern: "walls", enters: null, leaves: null },
    { pattern: "rug", enters: "floor", leaves: null },
    { pattern: "dust-sheet", enters: "floor", leaves: "props" },
    { pattern: "sofa", enters: "large", leaves: null },
    { pattern: "old-crate", enters: null, leaves: "large" },
    { pattern: "lamp", enters: "props", leaves: null },
  ],
};

function patterns(state: IAutoMovieBuildupState): [string[], string[]] {
  return [
    state.present.map((part: IAutoMovieBuildup.IPart): string => part.pattern),
    state.absent.map((part: IAutoMovieBuildup.IPart): string => part.pattern),
  ];
}

function resolved(stage: string): IAutoMovieBuildupState {
  const result: ReturnType<typeof resolveBuildup> = resolveBuildup(DRESSING, stage);
  assert.ok(result.success, JSON.stringify(result));
  return result.value;
}

function refusal(result: ReturnType<typeof resolveBuildup>): string {
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  return result.errors.map(({ reason }) => reason).join("\n");
}

void test("stands a part over the half-open interval from its entry to its exit", (): void => {
  const floor: IAutoMovieBuildupState = resolved("floor");
  assert.deepEqual([floor.stage.id, floor.index], ["floor", 0]);
  assert.deepEqual(patterns(floor), [
    ["walls", "rug", "dust-sheet", "old-crate"],
    ["sofa", "lamp"],
  ]);
  assert.deepEqual(patterns(resolved("large")), [
    ["walls", "rug", "dust-sheet", "sofa"],
    ["old-crate", "lamp"],
  ]);
  const props: IAutoMovieBuildupState = resolved("props");
  assert.deepEqual(patterns(props), [
    ["walls", "rug", "sofa", "lamp"],
    ["dust-sheet", "old-crate"],
  ]);
});

void test("returns the input records in input order", (): void => {
  const props: IAutoMovieBuildupState = resolved("props");
  assert.strictEqual(props.present[0], DRESSING.parts[0]);
  assert.strictEqual(props.stage, DRESSING.stages[2]);
});

void test("refuses a duplicate stage, an undeclared stage, an empty span and an unknown asked stage", (): void => {
  assert.match(
    refusal(resolveBuildup({ stages: [...DRESSING.stages, { id: "floor", label: "again" }], parts: [] }, "floor")),
    /stage "floor" is declared twice/,
  );
  assert.match(
    refusal(resolveBuildup({ stages: DRESSING.stages, parts: [{ pattern: "vase", enters: "dressing", leaves: null }] }, "floor")),
    /"vase" names undeclared stage "dressing"/,
  );
  assert.match(
    refusal(resolveBuildup({ stages: DRESSING.stages, parts: [{ pattern: "tarp", enters: "large", leaves: "large" }] }, "props")),
    /"tarp" leaves at "large", which does not come after/,
  );
  assert.match(refusal(resolveBuildup(DRESSING, "garden")), /no stage "garden"/);
});
