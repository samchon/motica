
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieMotionInvertebrate } from "../../../legged/AutoMovieMotionInvertebrate";
import { prepareStride } from "./prepareStride";

/** Two strides a second from 2 to 3.25 s: two and a half turns. */
const CLOCK: AutoMovieMotionInvertebrate.IStride = { start: 2, end: 3.25, frequency: 2 };
const PAIRS = [
  { left: "l1", right: "r1" },
  { left: "l2", right: "r2" },
];

describe("prepareStride", () => {
  test("times the gait's footfalls on a stride clock over the window", () => {
    const result = prepareStride(CLOCK, { pairs: PAIRS, duty: 0.75, lag: 0.25, opposition: 0.5 });
    assert.ok(result.success);
    const stride = result.value;
    assert.equal(stride.name, "stride");
    assert.deepEqual(
      stride.footfalls(2).map(({ effector, touchdown, duty }) => [effector, touchdown, duty]),
      [
        ["l1", 0.25, 0.75],
        ["r1", 0.75, 0.75],
        ["l2", 0, 0.75],
        ["r2", 0.5, 0.75],
      ],
    );
    assert.deepEqual([stride.when(0.5), stride.when(2.5), stride.when(3)], [2.25, 3.25, Infinity]);
    assert.equal(stride.period(2.25), 0.5);
  });

  test("holds the clock before and after its window", () => {
    const result = prepareStride(CLOCK, { pairs: PAIRS, duty: 0.5, lag: 0.5, opposition: 0.5 });
    assert.ok(result.success);
    const stride = result.value;
    assert.deepEqual([stride.turns(1), stride.turns(4)], [0, 2.5]);
    assert.deepEqual([stride.period(1), stride.period(4)], [Infinity, Infinity]);
    assert.deepEqual([stride.phase(4), stride.count(4)], [0.5, 2]);
  });

  test("reports gait and clock findings from the same invalid stride", () => {
    const refused = prepareStride(
      { ...CLOCK, frequency: 0, end: CLOCK.start },
      { pairs: PAIRS, duty: 0, lag: 0.5, opposition: 0.5 },
    );
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.deepEqual(
      refused.errors.map(({ cause, axis, value }) => [cause, axis, value]),
      [["duty", "duty", 0], ["frequency", "frequency", 0], ["end", "end", CLOCK.start]],
    );
  });
});
