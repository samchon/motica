import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionLocalScaleMinorant } from "./createConstructionLocalScaleMinorant";
import type { IAutoMovieConstructionLocalScaleMinorant } from "@automovie/interface";


type Cap = IAutoMovieConstructionLocalScaleMinorant.ICap;
type Result = IAutoMovieConstructionLocalScaleMinorant.IResult;
type Stage = IAutoMovieConstructionLocalScaleMinorant.IRefused["stage"];
type Certificate = IAutoMovieConstructionLocalScaleMinorant.Certify;

function cap(index: number, factor: number): Cap {
  return { index, factor, logarithm: Math.log(factor) };
}

interface IRefusal {
  values: number[];
  caps: Cap[];
  stage: Stage;
  index: number | null;
  calls: number;
  certify?: Certificate;
  reason?: string;
}

function refuses(cases: IRefusal[]): void {
  for (const { values, caps, stage, index, calls, certify, reason } of cases) {
    let count: number = 0;
    const result: Result = createConstructionLocalScaleMinorant(
      values,
      caps,
      (column: number, factor: number, forward: boolean): string | null => {
        count++;
        return certify?.(column, factor, forward) ?? null;
      },
    );
    if (result.success) assert.fail(`${stage} was accepted`);
    assert.equal(result.value.stage, stage);
    assert.equal(result.value.index, index);
    assert.equal(count, calls, stage);
    assert.equal(result.errors.length, 1);
    if (reason === undefined) assert.ok(result.errors[0]!.reason.length > 0);
    else assert.equal(result.errors[0]!.reason, reason);
  }
}

describe("createConstructionLocalScaleMinorant", () => {
  test("keeps a field already at or below its caps, including a positive subnormal", () => {
    for (const [values, caps, expectedCalls] of [
      [[0.5, 0.25], [cap(1, 0.5), cap(0, 0.75)], 4],
      [[0.5], [cap(0, 0.5)], 2],
      [[Number.MIN_VALUE], [cap(0, Number.MIN_VALUE)], 2],
    ] as const) {
      let calls: number = 0;
      const result: Result = createConstructionLocalScaleMinorant(
        values, caps, () => { calls++; return null; },
      );
      assert.deepEqual(result, { success: true, value: { alpha: 1, field: values, limitingIndices: [] } });
      assert.equal(calls, expectedCalls);
    }
  });

  test("uses the preceding binary64 fraction once and certifies forward and backward columns", () => {
    // The representable predecessor of one half is 2^-54 below it.
    const alpha: number = 0.5 - 2 ** -54;
    for (const [caps, limitingIndices] of [
      [[cap(0, 0.5), cap(1, 1)], [0]],
      [[cap(0, 0.5), cap(1, 0.25)], [0, 1]],
    ] as const) {
      const values: number[] = [1, 0.5, 0.25];
      const original: Cap[] = structuredClone([...caps]);
      const calls: [number, number, boolean][] = [];
      const result: Result = createConstructionLocalScaleMinorant(
        values, caps, (index: number, factor: number, forward: boolean): null => {
          calls.push([index, factor, forward]);
          return null;
        },
      );
      const field: number[] = [alpha, 0.25 - 2 ** -55, 0.125 - 2 ** -56];
      assert.deepEqual(result, { success: true, value: { alpha, field, limitingIndices } });
      assert.deepEqual(calls, [
        [0, 0.5, true], [1, original[1]!.factor, true],
        [0, field[0]!, true], [1, field[1]!, true], [2, field[2]!, false],
      ]);
      assert.deepEqual(values, [1, 0.5, 0.25]);
      assert.deepEqual(caps, original);
    }
  });

  test("reports the failed certificate or arithmetic stage without retrying", () => {
    const reason: string = "analytic certificate refused";
    refuses([
      { values: [0.25], caps: [cap(0, 0.5)], stage: "held-certificate", index: 0, calls: 1,
        certify: (_index, factor) => factor <= 0.25 ? null : reason, reason },
      { values: [1], caps: [cap(0, 0.5)], stage: "candidate-certificate", index: 0, calls: 2,
        certify: (_index, factor) => factor >= 0.5 ? null : reason, reason },
      { values: [1, 0.5], caps: [cap(0, 0.5)], stage: "candidate-certificate", index: 1, calls: 3,
        certify: (_index, _factor, forward) => forward ? null : reason, reason },
      { values: [0.5], caps: [{ ...cap(0, 0.5), logarithm: Math.log(0.25) }],
        stage: "candidate-log", index: 0, calls: 1 },
      { values: [1], caps: [cap(0, Number.MIN_VALUE)], stage: "alpha", index: null, calls: 1 },
      { values: [1, Number.MIN_VALUE], caps: [cap(0, 2 ** -1022)],
        stage: "candidate-field", index: 1, calls: 1 },
    ]);
  });

  test("refuses invalid field and cap inputs before certifying any column", () => {
    refuses([
      { values: [], caps: [cap(0, 1)], stage: "input-field", index: null, calls: 0 },
      { values: [1], caps: [], stage: "input-cap", index: null, calls: 0 },
      ...[0, -1, 2].map((value: number): IRefusal =>
        ({ values: [value], caps: [cap(0, 1)], stage: "input-field", index: 0, calls: 0 })),
      ...[0, -1, 2].map((factor: number): IRefusal =>
        ({ values: [1], caps: [{ index: 0, factor, logarithm: 0 }], stage: "input-cap", index: 0, calls: 0 })),
      ...[-1, 1].map((index: number): IRefusal =>
        ({ values: [1], caps: [cap(index, 1)], stage: "input-cap", index: null, calls: 0 })),
      { values: [1], caps: [{ ...cap(0, 1), logarithm: Number.MIN_VALUE }],
        stage: "input-cap", index: 0, calls: 0 },
      { values: [1], caps: [cap(0, 1), cap(0, 1)], stage: "input-cap", index: 0, calls: 0 },
    ]);
  });
});
