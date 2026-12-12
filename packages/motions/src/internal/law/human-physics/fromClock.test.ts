import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionEvent } from "@automovie/interface";

import type { IClock } from "./IClock";
import { fromClock } from "./fromClock";

const EVENTS: IAutoMovieMotionEvent[] = [
  { name: "lift", time: 0.3 },
  { name: "lift", time: 0.9 },
  { name: "land", time: 1.6 },
];

function countedClock(): { clock: IClock; count: () => number } {
  let reads: number = 0;
  return {
    clock: {
      end: 2,
      events: (): IAutoMovieMotionEvent[] => {
        ++reads;
        return EVENTS;
      },
    },
    count: (): number => reads,
  };
}

describe("fromClock", () => {
  test("skips materializing clock events for start/end bounds and reads them once for event bounds", () => {
    const boundary = countedClock();
    assert.deepEqual(
      fromClock(
        { balance: { by: "hips", from: { event: "start" }, to: { event: "end" }, weight: 0.8 } },
        {},
        0,
        boundary.clock,
      ),
      { by: "hips", start: 0, end: 2, weight: 0.8, ramp: { in: 0, out: 0 } },
    );
    assert.equal(boundary.count(), 0);

    const local = countedClock();
    const win = fromClock(
      {
        balance: {
          by: "trunk",
          from: { event: "lift", index: 1 },
          to: { event: "land" },
          weight: 0.5,
          ramp: { in: 0.1, out: 0.1 },
        },
      },
      {},
      0,
      local.clock,
    );
    assert.deepEqual(win, {
      by: "trunk",
      start: 0.9,
      end: 1.6,
      weight: 0.5,
      ramp: { in: 0.1, out: 0.1 },
    });
    assert.equal(local.count(), 1);
  });

  test("refuses reversed event windows on balance.to without extra event reads", () => {
    const local = countedClock();
    const findings: IAutoMovieMotionError[] = [];
    const result = fromClock(
          { balance: { by: "hips", from: { event: "land" }, to: { event: "lift" } } },
          {},
          0,
          local.clock,
          undefined,
          (finding): void => { findings.push(finding); },
    );
    assert.equal(result, null);
    assert.deepEqual(findings.map(({ domain, axis, value }) => ({ domain, axis, value })), [
      { domain: "motion", axis: "balance.to", value: 0.3 },
    ]);
    assert.equal(local.count(), 1);
  });
});
