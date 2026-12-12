import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { ordered } from "./ordered";
import { isHumanMotionAbort, type HumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/** The refusal `run` throws. */
function refusal(run: () => unknown): HumanMotionAbort {
  try {
    run();
  } catch (error) {
    if (isHumanMotionAbort(error)) return error;
    throw error;
  }
  assert.fail("expected a refusal");
}

const PEOPLE = {
  performers: [{ subject: "ana" }, { subject: "ben" }, { subject: "ana" }],
  props: [{ subject: "cup" }],
};

describe("ordered", () => {
  test("plans each entity after what it reads, ties by input order", () => {
    // c reads a; a reads b; d reads nothing; b reads a performer only.
    // Ready first: b (0 entity reads) at 1 and d at 3; b goes first, then a,
    // then c (index 2) before d (index 3).
    assert.deepEqual(
      ordered(PEOPLE, [
        { id: "a", reads: ["b"] },
        { id: "b", reads: ["ana"] },
        { id: "c", reads: ["a"] },
        { id: "d" },
      ]),
      [1, 0, 2, 3],
    );
  });

  test("keeps input order when nothing reads another entity", () => {
    assert.deepEqual(
      ordered(PEOPLE, [{ id: "x" }, { id: "y", reads: ["ben"] }, { id: "z" }]),
      [0, 1, 2],
    );
  });

  test("refuses the first repeated id at its own place", () => {
    const error: HumanMotionAbort = refusal(() =>
      ordered(PEOPLE, [{ id: "x" }, { id: "y" }, { id: "x" }, { id: "y" }]),
    );
    assert.equal(error.axis, "entities[2].id");
    assert.equal(error.value, "x");
  });

  test("refuses an id a performer or a prop already takes", () => {
    assert.equal(refusal(() => ordered(PEOPLE, [{ id: "ben" }])).axis, "entities[0].id");
    assert.equal(refusal(() => ordered(PEOPLE, [{ id: "k" }, { id: "cup" }])).axis, "entities[1].id");
  });

  test("refuses a read of an unknown id with the entities and unique performers as alternatives", () => {
    const error: HumanMotionAbort = refusal(() =>
      ordered(PEOPLE, [{ id: "x" }, { id: "y", reads: ["x", "cup"] }]),
    );
    assert.equal(error.axis, "entities[1].reads");
    assert.equal(error.value, "cup");
    assert.deepEqual(error.feasible, {
      kind: "alternatives",
      values: ["x", "y", "ana", "ben"],
    });
  });

  test("refuses a cycle with the entities left unplanned", () => {
    const error: HumanMotionAbort = refusal(() =>
      ordered(PEOPLE, [
        { id: "free" },
        { id: "p", reads: ["q"] },
        { id: "q", reads: ["p"] },
      ]),
    );
    assert.equal(error.axis, "reads");
    assert.deepEqual(error.value, ["p", "q"]);
  });
});
