import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IBalletStepAdmitted } from "./IBalletStepAdmitted";
import { admitBalletStep } from "./admitBalletStep";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("admitBalletStep", (): void => {
  test("admits default 35-degree turnout, rounds the five foot positions, and accepts single or double turns", (): void => {
    const defaults: IBalletStepAdmitted = requireMotionValue(admitBalletStep({}, 45));
    assert.deepEqual(defaults, { turnout: 35, position: 1, turns: 1 });

    const boundary: IBalletStepAdmitted = requireMotionValue(admitBalletStep(
      { turnout: 45, position: 3.6, turns: 2 },
      45,
    ));
    assert.deepEqual(boundary, { turnout: 45, position: 4, turns: 2 });
    assert.equal(requireMotionValue(admitBalletStep({ turnout: 0 }, 45)).turnout, 0);
  });

  test("refuses turnout beyond the hip range, positions outside 1..5, and turn counts other than 1 or 2", (): void => {
    for (const turnout of [-1, 46]) {
      const error: IAutoMovieMotionError = readMotionFinding(admitBalletStep({ turnout }, 45));
      assert.equal(error.kind, "parameter");
      assert.equal(error.axis, "turnout");
      assert.equal(error.value, turnout);
    }
    for (const position of [0, 6]) {
      const error: IAutoMovieMotionError = readMotionFinding(admitBalletStep({ position }, 45));
      assert.equal(error.kind, "parameter");
      assert.equal(error.axis, "position");
      assert.equal(error.value, position);
    }
    for (const turns of [0, 3]) {
      const error: IAutoMovieMotionError = readMotionFinding(admitBalletStep({ turns }, 45));
      assert.equal(error.kind, "parameter");
      assert.equal(error.axis, "turns");
      assert.equal(error.value, turns);
    }
  });
});
