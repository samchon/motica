import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieJointConstraint, IAutoMovieViolationAppendSink } from "@automovie/interface";

import { validateJointConstraint } from "./validateJointConstraint";

function check(over: object): [unknown, unknown][] {
  const items: [unknown, unknown][] = [];
  const out = { push: (_: unknown, path: unknown, __: unknown, value: unknown): void => void items.push([path, value]) };
  const constraint = { flexion: null, abduction: null, twist: null, ...over } as IAutoMovieJointConstraint;
  validateJointConstraint(constraint, "$c", out as unknown as IAutoMovieViolationAppendSink);
  return items;
}

const range = (min: number, max: number) => ({ min, max });

describe("validateJointConstraint", (): void => {
  test("ordered ranges alone are valid, and each reversed one is reported", (): void => {
    assert.deepEqual(check({ flexion: range(-10, 90), twist: range(0, 0) }), []);
    assert.deepEqual(check({ flexion: range(1, 0), abduction: range(5, -5) }), [
      ["$c.flexion", range(1, 0)],
      ["$c.abduction", range(5, -5)],
    ]);
  });

  test("a swing-twist joint needs ordered twist and both swing ranges", (): void => {
    assert.deepEqual(check({ flexion: range(0, 1), abduction: range(0, 1), swingTwist: { twist: range(0, 1) } }), []);
    assert.deepEqual(check({ swingTwist: { twist: range(2, 1) } }), [
      ["$c.swingTwist.twist", range(2, 1)],
      ["$c.flexion", null],
      ["$c.abduction", null],
    ]);
  });

  test("a flexed abduction ceiling rises from a moving abduction at positive flexion", (): void => {
    assert.deepEqual(check({ abduction: range(0, 40), abductionFlexed: { flexion: 90, max: 40 } }), []);
    for (const over of [
      { abductionFlexed: { flexion: 90, max: 60 } },
      { abduction: range(0, 40), abductionFlexed: { flexion: 0, max: 60 } },
      { abduction: range(0, 40), abductionFlexed: { flexion: 90, max: 30 } },
    ])
      assert.deepEqual(check(over).map((item) => item[0]), ["$c.abductionFlexed"]);
  });

  test("a flexed external-rotation ceiling rises from a moving twist at positive flexion", (): void => {
    assert.deepEqual(check({ twist: range(-45, 45), twistFlexed: { flexion: 90, max: 58.9 } }), []);
    for (const over of [
      { twistFlexed: { flexion: 90, max: 60 } },
      { twist: range(-45, 45), twistFlexed: { flexion: 0, max: 60 } },
      { twist: range(-45, 45), twistFlexed: { flexion: 90, max: 30 } },
    ])
      assert.deepEqual(check(over).map((item) => item[0]), ["$c.twistFlexed"]);
  });

  test("a swing cone must be positive and admit the least swing of the ranges", (): void => {
    // With abduction null, the least swing over flexion [30, 60] is 30 degrees.
    assert.deepEqual(check({ flexion: range(30, 60), swingDeg: 31 }), []);
    assert.deepEqual(check({ flexion: range(30, 60), swingDeg: 29 }), [["$c.swingDeg", 29]]);
    assert.deepEqual(check({ swingDeg: 0 }), [["$c.swingDeg", 0]]);
    // A range through zero admits the rest pose under any cone.
    assert.deepEqual(check({ flexion: range(-30, 60), swingDeg: 1 }), []);
  });
});
