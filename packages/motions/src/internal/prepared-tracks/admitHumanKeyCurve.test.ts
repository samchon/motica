import assert from "node:assert/strict";
import { test } from "vitest";

import { admitHumanKeyCurve } from "./admitHumanKeyCurve";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("retains an admitted curve and carries only the diagnostics a caller can repair", (): void => {
  const curve: (seconds: number) => number = (seconds: number): number => seconds;
  assert.equal(requireMotionValue(admitHumanKeyCurve({ success: true, value: curve })), curve);

  const error: IAutoMovieMotionError = readMotionFinding(
    admitHumanKeyCurve({
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "range",
        severity: "error",
        cause: "velocity",
        path: "$input.keys[1].velocity",
        axis: "keys[1].velocity",
        value: -3,
        feasible: { kind: "range", minimum: 0, maximum: 4, unit: "m/s" },
        expected: "a non-negative outgoing rate",
        reason: "the outgoing tangent reverses the movement",
        fix: "set the outgoing rate to zero",
      }],
    }),
  );
  assert.equal(error.kind, "parameter");
  assert.equal(error.axis, "keys[1].velocity");
  assert.equal(error.value, -3);
  assert.deepEqual(error.feasible, {
    kind: "range",
    minimum: 0,
    maximum: 4,
    unit: "m/s",
  });
  assert.equal(
    error.reason,
    "the declared tangent turns the curve back between keys",
  );
  assert.equal(error.fix, "set the outgoing rate to zero");
});
