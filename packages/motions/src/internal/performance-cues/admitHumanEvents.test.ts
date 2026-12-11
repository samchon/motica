import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { preparedMotion } from "../test/motions/preparedMotion";
import { admitHumanEvents } from "./admitHumanEvents";

describe("admitHumanEvents", () => {
  test("admits events within [0, end] up to the 1 ns edge tolerance and refuses events outside with range feasibility", () => {
    const base: IAutoMovieMotionHumanPrepared = {
      ...preparedMotion.of([]),
      end: 1.5,
    };

    const valid: IAutoMovieMotionHumanPrepared = {
      ...base,
      events: [
        { name: "startEdge", time: -5e-10 },
        { name: "mid", time: 0.75 },
        { name: "endEdge", time: 1.5 + 5e-10 },
      ],
    };
    const accepted: ReturnType<typeof admitHumanEvents> = admitHumanEvents("wave", valid);
    assert.ok(accepted.success);
    assert.equal(accepted.value, valid);

    {
      const finding: IAutoMovieMotionError = readMotionFinding(admitHumanEvents("wave", {
          ...base,
          events: [{ name: "early", time: -2e-9 }],
        }));
      assert.ok(finding.kind === "parameter" &&
        finding.axis === "events" &&
        finding.value === -2e-9 &&
        finding.feasible?.kind === "range" &&
        finding.feasible.minimum === 0 &&
        finding.feasible.maximum === 1.5);
    }

    {
      const finding: IAutoMovieMotionError = readMotionFinding(admitHumanEvents("wave", {
          ...base,
          events: [{ name: "late", time: 1.5 + 2e-9 }],
        }));
      assert.ok(finding.kind === "parameter" &&
        finding.axis === "events" &&
        finding.value === 1.5 + 2e-9);
    }
  });
});
