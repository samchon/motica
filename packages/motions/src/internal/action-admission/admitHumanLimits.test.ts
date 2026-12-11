import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanLimits,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanLimits } from "./admitHumanLimits";

test("admits narrowings that share a range or do not overlap in time", (): void => {
  assert.equal(admitHumanLimits([
      prepareHumanPart({ limits: [elbow(0, 40, 0, 1)] }),
      prepareHumanPart({
        limits: [elbow(30, 140, 0.5, 2), elbow(90, 140, 1, 2)],
      }),
    ]), undefined);
});

test("refuses two overlapping narrowings that leave a joint axis no range", (): void => {
  assert.partialDeepStrictEqual(admitHumanLimits([
        prepareHumanPart({ limits: [elbow(0, 40, 0, 1)] }),
        prepareHumanPart({ limits: [elbow(90, 140, 0.5, 2)] }),
      ])?.finding, {
      kind: "parameter",
      axis: "limits[1].joints.rightLowerArm.flexion",
      value: { minimum: 90, maximum: 140 },
      feasible: { kind: "range", minimum: 0, maximum: 40, unit: "degrees" },
    },
  );
});

/** The right elbow's flexion narrowed to a range over a window, its other axes free. */
function elbow(
  minimum: number,
  maximum: number,
  start: number,
  end: number,
): IAutoMovieMotionHumanAuthoring.ILimit {
  const free: IAutoMovieMotionHumanLimits.IRange = {
    minimum: -180,
    maximum: 180,
  };
  return {
    joints: {
      rightLowerArm: {
        flexion: { minimum, maximum },
        abduction: free,
        twist: free,
      },
    },
    start,
    end,
  };
}
