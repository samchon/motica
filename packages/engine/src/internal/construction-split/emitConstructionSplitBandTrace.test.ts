import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstructionSplitBandTrace } from "@automovie/interface";


import { emitConstructionSplitBandTrace } from "./emitConstructionSplitBandTrace";

describe("emitConstructionSplitBandTrace", () => {
  const collect = (): [IAutoMovieConstructionSplitBandTrace.IEvent[], IAutoMovieConstructionSplitBandTrace.Sink] => {
    const events: IAutoMovieConstructionSplitBandTrace.IEvent[] = [];
    return [events, (event) => events.push(event)];
  };

  test("emits nothing without a sink", () => {
    emitConstructionSplitBandTrace(undefined, { kind: "refusal", stage: "local", reason: "x", pass: null });
  });

  test("emits a refusal as a copy", () => {
    const [events, sink] = collect();
    const event: IAutoMovieConstructionSplitBandTrace.IEvent = { kind: "refusal", stage: "columns", reason: "folded", pass: 2 };
    emitConstructionSplitBandTrace(sink, event);
    assert.deepEqual(events, [event]);
    assert.notEqual(events[0], event);
  });

  test("emits a prepared event with its own arrays and columns", () => {
    const [events, sink] = collect();
    const column = {
      start: { point: [0, 0, 0], first: [1, 0, 0], second: [0, 0, 0] },
      end: { point: [1, 0, 0], first: [1, 0, 0], second: [0, 0, 0] },
    };
    const event = {
      kind: "prepared",
      childPhases: [0, 1],
      columns: [column],
      backward: [false],
      forwardIndices: [0],
      factors: [1],
    } as unknown as IAutoMovieConstructionSplitBandTrace.IEvent;
    emitConstructionSplitBandTrace(sink, event);
    assert.deepEqual(events, [event]);
    const copy = events[0] as unknown as typeof column & { columns: (typeof column)[]; childPhases: number[] };
    assert.notEqual(copy.childPhases, (event as unknown as { childPhases: number[] }).childPhases);
    assert.notEqual(copy.columns[0]!.start.point, column.start.point);
    assert.notEqual(copy.columns[0]!.end.second, column.end.second);
  });

  test("emits a minorant result with its own arrays", () => {
    const [events, sink] = collect();
    const event: IAutoMovieConstructionSplitBandTrace.IEvent = {
      kind: "minorant",
      result: { success: true, value: { field: [0.25, 0.5], alpha: 0.5, limitingIndices: [1] } },
    };
    emitConstructionSplitBandTrace(sink, event);
    assert.deepEqual(events, [event]);
    const read = events[0];
    assert.ok(read?.kind === "minorant" && read.result.success && event.result.success);
    assert.notEqual(read.result.value.field, event.result.value.field);
    assert.notEqual(read.result.value.limitingIndices, event.result.value.limitingIndices);
  });

  test("emits a local pass with its own targets and adjustments", () => {
    const [events, sink] = collect();
    const event = {
      kind: "local-pass",
      backward: [true],
      own: [{ index: 0 }],
      goal: [{ index: 1 }],
      envelope: [1],
      smooth: [2],
      field: [3],
      adjustments: [{ index: 0 }],
    } as unknown as IAutoMovieConstructionSplitBandTrace.IEvent;
    emitConstructionSplitBandTrace(sink, event);
    assert.deepEqual(events, [event]);
    const copy = events[0] as unknown as { own: object[]; adjustments: object[] };
    const source = event as unknown as { own: object[]; adjustments: object[] };
    assert.notEqual(copy.own[0], source.own[0]);
    assert.notEqual(copy.adjustments[0], source.adjustments[0]);
  });
});
