import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieShotPredicate } from "@automovie/interface";

import { prepareEvaluateShotPredicate } from "./prepareEvaluateShotPredicate";
import { shotContractDiagnostic } from "./shotContractDiagnostic";

const missing = shotContractDiagnostic({
  kind: "type",
  path: "$shot.compiled.scene.nodes",
  value: "a",
  expected: "The scene contains the named node.",
  reason: "node \"a\" is absent",
  fix: "Stage the named node.",
});

function readerOf(position: (t: number) => number): Parameters<typeof prepareEvaluateShotPredicate>[0] {
  return {
    prepareSpatial: () => ({
      success: true,
      value: (t) => ({ x: position(t), y: 0, z: 0 }),
    }),
    prepareSpatialPair: () => ({ success: false, value: null, errors: [missing] }),
    prepareJointAngle: () => ({ success: false, value: null, errors: [missing] }),
  };
}

function predicate(operator: IAutoMovieShotPredicate["operator"], value: number, tolerance: number): IAutoMovieShotPredicate {
  return {
    kind: "position",
    subject: { kind: "node", id: "a" },
    axis: "x",
    operator,
    value,
    tolerance,
  };
}

function passes(
  evaluate: ReturnType<typeof prepareEvaluateShotPredicate>,
  times: readonly number[],
): boolean[] {
  return times.map((time) => {
    const result = evaluate(time);
    assert.ok(result.success);
    return result.value.passed;
  });
}

describe("prepareEvaluateShotPredicate", (): void => {
  test("== passes within the tolerance, inclusive", (): void => {
    const evaluate = prepareEvaluateShotPredicate(readerOf((t) => t), predicate("==", 1, 0.5));
    assert.deepEqual(passes(evaluate, [0.5, 1.5, 1.6]), [true, true, false]);
  });

  test("<= and >= widen their bound by the tolerance", (): void => {
    const atMost = prepareEvaluateShotPredicate(readerOf((t) => t), predicate("<=", 1, 0.25));
    const atLeast = prepareEvaluateShotPredicate(readerOf((t) => t), predicate(">=", 1, 0.25));
    assert.deepEqual(passes(atMost, [1.25, 1.5]), [true, false]);
    assert.deepEqual(passes(atLeast, [0.75, 0.5]), [true, false]);
  });

  test("reports the measured value with the predicate", (): void => {
    const p: IAutoMovieShotPredicate = predicate("==", 0, 0);
    const result = prepareEvaluateShotPredicate(readerOf(() => 2), p)(0);
    assert.deepEqual(result, { success: true, value: { predicate: p, actual: 2, passed: false } });
  });

  test("unavailable operands fail without a measured value", (): void => {
    const p: IAutoMovieShotPredicate = predicate("==", 0, 1);
    const result = prepareEvaluateShotPredicate({
      ...readerOf(() => 0),
      prepareSpatial: () => ({ success: false, value: null, errors: [missing] }),
    }, p)(0);
    assert.deepEqual(result, {
      success: false,
      value: { predicate: p, actual: null, passed: false },
      errors: [missing],
    });
  });

  test("propagates a broken sampling invariant without changing the exception", (): void => {
    const failure: Error = new Error("the prepared reader lost its clip");
    const evaluate = prepareEvaluateShotPredicate(readerOf(() => {
      throw failure;
    }), predicate("==", 0, 1));
    assert.throws(() => evaluate(0), (error: unknown) => error === failure);
  });
});
