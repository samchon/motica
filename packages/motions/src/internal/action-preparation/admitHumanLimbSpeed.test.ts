import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
} from "@automovie/interface";

import { admitHumanLimbSpeed } from "./admitHumanLimbSpeed";

test("admits the exact vector speed limit and diagnoses a faster later segment", () => {
  const position: IAutoMovieMotionHumanPreparedCurve = {
    times: [0, 2, 3],
    width: 3,
    degree: 1,
    // Rates (3, 4, 0) and (6, 8, 0) give speeds 5 and 10 m/s.
    coefficients: [0, 3, 0, 4, 0, 0, 6, 6, 8, 8, 0, 0],
  };
  const held: IAutoMovieMotionHumanPreparedCurve = {
    times: [0],
    width: 1,
    degree: 0,
    coefficients: [0],
  };
  const limb: IAutoMovieMotionHumanPreparedLimb = {
    type: "limb",
    start: 0,
    end: 3,
    limb: "leftArm",
    position,
    rotation: {
      ...held,
      width: 4,
      coefficients: [0, 0, 0],
      origins: [0, 0, 0, 1],
    },
    swivel: held,
    twist: held,
  };

  assert.equal(admitHumanLimbSpeed(limb, 10).success, true);
  const declined: ReturnType<typeof admitHumanLimbSpeed> = admitHumanLimbSpeed(limb, 5);
  assert.ok(!declined.success);
  const error: (typeof declined.errors)[number] | undefined = declined.errors[0];
  assert.ok(error !== undefined);
  assert.equal(error.kind, "reach");
  assert.equal(error.axis, "duration");
  assert.equal(error.value, 3);
  assert.deepEqual(error.feasible, {
        kind: "range",
        // At twice the admitted speed, six seconds need one more 30 fps frame.
        minimum: 6 + 1 / 30,
        maximum: null,
        unit: "s",
  });
});
