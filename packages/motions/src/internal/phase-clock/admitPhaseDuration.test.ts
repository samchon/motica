import type { IAutoMovieMotionError } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { admitPhaseDuration } from "./admitPhaseDuration";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("returns a length of 0 or more seconds as given, an unbounded one included", () => {
  for (const length of [0, 0.25, 3, Infinity])
    assert.equal(requireMotionValue(admitPhaseDuration("hold", length)), length);
});

test("refuses a negative length on its axis with the range from 0 seconds", () => {
  for (const length of [-Number.MIN_VALUE, -0.5])
    {
      const finding: IAutoMovieMotionError = readMotionFinding(admitPhaseDuration("phases.hold", length));
      assert.ok(finding.kind === "parameter" &&
        finding.axis === "phases.hold" &&
        finding.feasible?.kind === "range" &&
        finding.feasible.minimum === 0 &&
        finding.feasible.maximum === null);
    }
});
