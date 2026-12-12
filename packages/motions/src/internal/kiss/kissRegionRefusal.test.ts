import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { kissRegionRefusal } from "./kissRegionRefusal";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

const MISS: string =
  "at 0.521 s the spine and the neck bring the head point no nearer than 516.2 mm of the goal";

describe("kissRegionRefusal", () => {
  test("names the head command's reach on its goal as the kiss's region, keeping the miss", () => {
    const head: IAutoMovieMotionError = toHumanMotionError({
      kind: "reach",
      axis: "goal.target",
      value: 0.5162,
      reason: MISS,
      fix: "bring the target nearer the head, or step or lean closer first",
    });
    const refusal = kissRegionRefusal(head, "cheekLeft");
    assert.equal(refusal.kind, "reach");
    assert.equal(refusal.axis, "region");
    assert.equal(refusal.value, "cheekLeft");
    assert.equal(refusal.feasible, null);
    assert.ok(refusal.reason.includes("cheekLeft") && refusal.reason.includes(MISS));
    assert.ok(refusal.fix.includes("partner"));
    // Still unlocated: the authoring's location fills the place afterwards.
    assert.equal(refusal.performer, "");
    assert.equal(refusal.act, "");
    assert.equal(refusal.instance, 0);
  });

  test("keeps a place the head refusal already names", () => {
    const head: IAutoMovieMotionError = toHumanMotionError({
      kind: "reach",
      performer: "tia",
      act: "cheekKiss",
      instance: 1,
      group: 2,
      axis: "goal.target",
      value: 0.3,
      reason: MISS,
      fix: "bring the target nearer the head",
    });
    const refusal = kissRegionRefusal(head, "forehead");
    assert.deepEqual(
      [refusal.performer, refusal.act, refusal.instance, refusal.group],
      ["tia", "cheekKiss", 1, 2],
    );
  });

  test("passes every other error through as the very same object", () => {
    const others: IAutoMovieMotionError[] = [
      toHumanMotionError({
        kind: "parameter",
        axis: "goal.target",
        value: 1,
        reason: "the instants are out of order",
        fix: "order the instants",
      }),
      toHumanMotionError({
        kind: "reach",
        axis: "hold",
        value: 1,
        reason: "too long",
        fix: "shorten it",
      }),
    ];
    for (const error of others) assert.equal(kissRegionRefusal(error, "forehead"), error);
  });
});
