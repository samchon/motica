import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanForceSustainedInput } from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanForces } from "./admitHumanForces";

/** A 120 N forward pull on the partner's right wrist from 0.4 to 1.4 s. */
const PULL: IAutoMovieMotionHumanForceSustainedInput = {
  kind: "sustained",
  subject: "uke",
  at: "wristRight",
  start: 0.4,
  end: 1.4,
  force: { x: 0, y: 0, z: 120 },
};

test("admits a force on the partner within the motion, its ends included", (): void => {
  assert.equal(admitHumanForces(
      "parts[0]",
      prepareHumanPart({ forces: [PULL, { ...PULL, start: 0, end: 2 }] }),
      "a",
      2,
    ), undefined);
});

test("refuses a window that leaves the motion or is reversed with the motion's range", (): void => {
  for (const window of [
    { start: 0.4, end: 2.5 },
    { start: -0.1, end: 1 },
    { start: 1.4, end: 0.4 },
  ])
    assert.partialDeepStrictEqual(admitHumanForces(
          "parts[0]",
          prepareHumanPart({ forces: [PULL, { ...PULL, ...window }] }),
          "a",
          2,
        ), {
        kind: "parameter",
        axis: "parts[0].forces[1]",
        value: { from: window.start, to: window.end },
        feasible: { kind: "range", minimum: 0, maximum: 2, unit: "s" },
      },
    );
});

test("refuses a force on the performer exerting it", (): void => {
  assert.partialDeepStrictEqual(admitHumanForces(
        "base",
        prepareHumanPart({ forces: [{ ...PULL, subject: "a" }] }),
        "a",
        2,
      ), {
      kind: "parameter",
      axis: "base.forces[0].subject",
      value: "a",
    },
  );
});
