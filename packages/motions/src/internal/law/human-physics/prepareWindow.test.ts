import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieMotionHumanScheduledInstant,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
} from "@automovie/interface";

import type { IClock } from "./IClock";
import type { IShift } from "./IShift";
import { fromClock } from "./fromClock";
import { prepare } from "./prepare";
import { prepareWindow } from "./prepareWindow";

const events: IAutoMovieMotionEvent[] = [
  { name: "lift", time: 0.25 },
  { name: "lift", time: 1 },
  { name: "land", time: 1.5 },
];

/** A shift over the given bounds with no ramp. */
function over(
  from: IAutoMovieMotionHumanBalance.IBound,
  to: IAutoMovieMotionHumanBalance.IBound,
  ramp: IAutoMovieMotionHumanBalance.IRamp = { in: 0, out: 0 },
): IShift {
  return { by: "hips", weight: 0.75, from, to, ramp };
}

describe("prepareWindow", () => {
  test("places a window on the action's own start, end and event occurrences", () => {
    const timing = { end: 2, events };
    assert.deepEqual(
      prepareWindow(over({ event: "start" }, { event: "end" }), 0, timing, undefined).value,
      { by: "hips", start: 0, end: 2, weight: 0.75, ramp: { in: 0, out: 0 } },
    );
    assert.deepEqual(
      prepareWindow(
        over(
          { event: "lift", index: 1, offset: 0.25 },
          { event: "end", offset: -0.25 },
        ),
        0,
        timing,
        undefined,
      ).value,
      { by: "hips", start: 1.25, end: 1.75, weight: 0.75, ramp: { in: 0, out: 0 } },
    );
  });

  test("reads an anchored bound on the performance clock less the action's offset", () => {
    const asked: AutoMovieMotionHumanScheduledInstant[] = [];
    const resolve: IAutoMovieMotionHumanActionContext.Instant = (instant) => {
      asked.push(instant);
      return { success: true, value: 3.5 };
    };
    const window = prepareWindow(
      over({ of: "partner", event: "land", index: 2, offset: 0.1 }, { event: "end" }),
      3,
      { end: 2, events },
      resolve,
    );
    assert.ok(window.success);
    assert.equal(window.value?.start, 0.5);
    assert.deepEqual(asked, [{ of: "partner", event: "land", index: 2, offset: 0.1 }]);
  });

  test("prepares no window for no shift, a zero weight or a span outside the action", () => {
    const timing = { end: 2, events };
    assert.equal(prepareWindow(null, 0, timing, undefined).value, null);
    assert.equal(
      prepareWindow(
        { ...over({ event: "start" }, { event: "end" }), weight: 0 },
        0,
        timing,
        undefined,
      ).value,
      null,
    );
    // Ends before the action starts, or opens after it ends.
    assert.equal(
      prepareWindow(over({ event: "start", offset: -2 }, { event: "start", offset: -1 }), 0, timing, undefined).value,
      null,
    );
    assert.equal(
      prepareWindow(over({ event: "end", offset: 1 }, { event: "end", offset: 2 }), 0, timing, undefined).value,
      null,
    );
  });

  test("keeps ramps that fit and shrinks ramps that do not to the span in their ratio", () => {
    const timing = { end: 2, events };
    assert.deepEqual(
      prepareWindow(over({ event: "start" }, { event: "end" }, { in: 0.5, out: 1.5 }), 0, timing, undefined).value?.ramp,
      { in: 0.5, out: 1.5 },
    );
    assert.deepEqual(
      prepareWindow(over({ event: "start" }, { event: "end" }, { in: 3, out: 1 }), 0, timing, undefined).value?.ramp,
      { in: 1.5, out: 0.5 },
    );
    // An instant cannot carry a ramp.
    assert.equal(
      prepareWindow(over({ event: "start" }, { event: "start" }, { in: 0.1, out: 0 }), 0, timing, undefined).value,
      null,
    );
    assert.notEqual(
      prepareWindow(over({ event: "start" }, { event: "start" }), 0, timing, undefined).value,
      null,
    );
  });

  test("refuses a reversed span, a negative occurrence, an absent event and an unresolved anchor", () => {
    const timing = { end: 2, events };
    const cases = [
      { shift: over({ event: "end" }, { event: "start" }), axis: "balance.to" },
      { shift: over({ event: "lift", index: -1 }, { event: "end" }), axis: "balance.from" },
      { shift: over({ event: "lift", index: 2 }, { event: "end" }), axis: "balance.from" },
      { shift: over({ event: "start" }, { event: "jump" }), axis: "balance.to" },
      { shift: over({ of: "partner", event: "land" }, { event: "end" }), axis: "balance.from" },
    ];
    for (const { shift, axis } of cases) {
      const result = prepareWindow(shift, 0, timing, undefined);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.deepEqual(result.errors.map((error) => error.axis), [axis]);
    }
  });
});

describe("fromClock", () => {
  /** A clock whose events getter counts its reads. */
  function counted(): ICountedClock {
    let reads: number = 0;
    return {
      clock: {
        end: 2,
        events: (): IAutoMovieMotionEvent[] => {
          ++reads;
          return events;
        },
      },
      reads: (): number => reads,
    };
  }

  test("reads the clock's events only for an event bound, and at most once", () => {
    const cases: IClockRequest[] = [
      { balance: { by: "hips", from: { event: "start" }, to: { event: "end" } }, expected: 0 },
      { balance: { by: "hips", from: { event: "lift" }, to: { event: "end" } }, expected: 1 },
      { balance: { by: "hips", from: { event: "start" }, to: { event: "land" } }, expected: 1 },
      { balance: { by: "hips", from: { event: "lift" }, to: { event: "land" } }, expected: 1 },
    ];
    for (const { balance, expected } of cases) {
      const { clock, reads } = counted();
      fromClock({ balance }, {}, 0, clock);
      assert.equal(reads(), expected);
    }
  });

  test("reads no events for a refused opening and resolves an anchored opening before the closing's events", () => {
    for (const from of [
      { event: "lift", index: -1 },
      { of: "partner", event: "lift" },
    ]) {
      const { clock, reads } = counted();
      const findings: IAutoMovieMotionError[] = [];
      const result = fromClock(
        { balance: { by: "hips", from, to: { event: "land" } } },
        {},
        0,
        clock,
        undefined,
        (finding) => { findings.push(finding); },
      );
      assert.equal(result, null);
      assert.deepEqual(findings.map((finding) => finding.axis), ["balance.from"]);
      assert.equal(reads(), 0);
    }
    const calls: string[] = [];
    fromClock(
      { balance: { by: "hips", from: { of: "partner", event: "lift" }, to: { event: "land" } } },
      {},
      0,
      {
        end: 2,
        events: (): IAutoMovieMotionEvent[] => {
          calls.push("events");
          return events;
        },
      },
      () => {
        calls.push("anchor");
        return { success: true, value: 0.5 };
      },
    );
    assert.deepEqual(calls, ["anchor", "events"]);
  });

  test("places the same window as a timing that lists the clock's events", () => {
    const balance: IAutoMovieMotionHumanBalance = {
      by: "trunk",
      from: { event: "lift", index: 1 },
      to: { event: "land" },
      weight: 0.5,
    };
    const { clock } = counted();
    assert.deepEqual(
      fromClock({ balance }, {}, 0, clock),
      prepare({ balance }, {}, 0, { end: 2, events }),
    );
  });

  test("would read the events twice if the opening read were not shared (controlled reproduction)", () => {
    // The closing bound reuses the opening's read; a second read is the
    // regression the count guard above catches.
    const { clock, reads } = counted();
    const shift: IShift = over({ event: "lift" }, { event: "land" });
    prepareWindow(shift, 0, { end: 2, events: [] }, undefined, clock.events);
    assert.equal(reads(), 1);
    prepareWindow(shift, 0, { end: 2, events: [] }, undefined, (): readonly IAutoMovieMotionEvent[] => {
      clock.events();
      return clock.events();
    });
    assert.equal(reads(), 3);
  });
});

interface ICountedClock {
  clock: IClock;
  reads: () => number;
}

interface IClockRequest {
  balance: IAutoMovieMotionHumanBalance;
  expected: number;
}
