import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryFeasibleModel,
  IAutoMovieRecoverySqpArc,
  IAutoMovieRecoverySqpOptions,
} from "@automovie/interface";

import { createRecoveryFeasibleSqpArc } from "./createRecoveryFeasibleSqpArc";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("createRecoveryFeasibleSqpArc", (): void => {
  const options: IAutoMovieRecoverySqpOptions = {
    maxSweeps: 64,
    minimumSingularRatio: 1e-8,
    maxEntries: 1_000_000,
    maxResidentEntries: 1_000_000,
    retainedEntries: 0,
    maxWork: 1e12,
  };
  /**
   * One coordinate in an identity metric with objective gradient `c` and the
   * affine row `offset - a d >= 0`.
   */
  function model(c: number, a: number, offset: number): IAutoMovieRecoveryFeasibleModel {
    const rows = [
      { indices: [0], values: [c], offset: 0 },
      { indices: [0], values: [a], offset },
    ];
    return {
      width: 1,
      rows,
      physicalRows: rows,
      fromMetric: (u: readonly number[]): number[] => u.slice(),
      toPhysicalCovector: (u: readonly number[]): number[] => u.slice(),
    };
  }

  test("takes the unconstrained metric descent when no row is selected", (): void => {
    let charged: number = 0;
    const arc: IAutoMovieRecoverySqpArc = requireRecoveryValue(createRecoveryFeasibleSqpArc(model(0.5, 1, 1), [1, 0], [-0.5], 1e-9, options, (work: number): undefined => {
      charged += work;
    }));
    assert.deepEqual([arc.report.qualified, arc.sqpStep, arc.multipliers, arc.selected], [true, [-0.5], [], []]);
    // The squared step length 0.25 is the nominal mixing weight.
    assert.deepEqual([arc.report.nominalMixWeight, arc.report.selectedRows, arc.report.coordinates], [0.25, 0, 0]);
    assert.equal(arc.correct, null, "no working factor, so no correction");
    assert.equal(charged, arc.report.work, "every charge is reported");
  });

  test("holds a selected row active with its nonnegative multiplier", (): void => {
    // The descent -1/2 would cross d >= -1/4, so the step stops at -1/4 and the
    // multiplier 1/4 balances the remaining gradient: 1/2 - 1/4 - 1/4 = 0.
    const arc: IAutoMovieRecoverySqpArc = requireRecoveryValue(createRecoveryFeasibleSqpArc(model(0.5, -1, 0.25), [1, 1], [-0.25], 1e-9, options, (): undefined => undefined));
    assert.deepEqual([arc.report.qualified, arc.selected, arc.report.coordinates, arc.report.designRatio], [true, [1], 1, 1]);
    assert.ok(arc.sqpStep !== null && Math.abs(arc.sqpStep[0] + 0.25) <= 1e-15, `${arc.sqpStep}`);
    assert.ok(arc.multipliers.length === 1 && Math.abs(arc.multipliers[0] - 0.25) <= 1e-15, `${arc.multipliers}`);
    assert.ok(arc.report.equalityResidual !== null && arc.report.equalityResidual <= 1e-15);
  });

  test("refuses a selected row whose multiplier would be negative", (): void => {
    // The row d <= 1/4 does not oppose the descent, so holding it active pulls.
    const arc: IAutoMovieRecoverySqpArc = requireRecoveryValue(createRecoveryFeasibleSqpArc(model(0.5, 1, 0.25), [1, 1], [0], 1e-9, options, (): undefined => undefined));
    assert.deepEqual([arc.report.reason, arc.step], ["working-dual-or-step-unresolved", null]);
  });

  test("names a unit-length affine step instead of mixing it", (): void => {
    const arc: IAutoMovieRecoverySqpArc = requireRecoveryValue(createRecoveryFeasibleSqpArc(model(2, 1, 4), [1, 0], [0], 1e-9, options, (): undefined => undefined));
    assert.deepEqual([arc.report.qualified, arc.sqpStep, arc.report.reason, arc.step], [true, [-2], "baseline-weight-one", null]);
  });

  test("refuses more selected rows than coordinates they touch", (): void => {
    const base: IAutoMovieRecoveryFeasibleModel = model(0.5, -1, 0.25);
    const rows = [...base.rows, { indices: [0], values: [1], offset: 1 }];
    const arc: IAutoMovieRecoverySqpArc = requireRecoveryValue(createRecoveryFeasibleSqpArc({ ...base, rows, physicalRows: rows }, [1, 1, 1], [0], 1e-9, options, (): undefined => undefined));
    assert.deepEqual([arc.report.reason, arc.report.selectedRows, arc.report.coordinates], ["working-rows-dependent-or-wide", 2, 1]);
  });

  test("refuses without a covector action, work or capacity before any solve", (): void => {
    const full: IAutoMovieRecoveryFeasibleModel = model(0.5, 1, 1);
    const blind: IAutoMovieRecoveryFeasibleModel = { width: full.width, rows: full.rows, physicalRows: full.physicalRows, fromMetric: full.fromMetric };
    assert.equal(requireRecoveryValue(createRecoveryFeasibleSqpArc(blind, [1, 0], [0], 1e-9, options, (): undefined => undefined)).report.reason, "covector-action-unavailable");
    let charged: number = 0;
    const idle: IAutoMovieRecoverySqpArc = requireRecoveryValue(createRecoveryFeasibleSqpArc(model(0.5, 1, 1), [1, 0], [0], 1e-9, { ...options, maxWork: 0 }, (work: number): undefined => {
      charged += work;
    }));
    assert.deepEqual([idle.report.reason, charged], ["auxiliary-work-unavailable", 0]);
    assert.equal(
      requireRecoveryValue(createRecoveryFeasibleSqpArc(model(0.5, 1, 1), [1, 0], [0], 1e-9, { ...options, maxEntries: 64 }, (): undefined => undefined)).report.reason,
      "auxiliary-capacity-unavailable",
    );
  });

  test("refuses mismatched arrays and a nonzero objective offset", (): void => {
    assert.throws(
      () => createRecoveryFeasibleSqpArc(model(0.5, 1, 1), [1], [0], 1e-9, options, (): undefined => undefined),
      /bounded current model and options required/u,
    );
    const shifted: IAutoMovieRecoveryFeasibleModel = model(0.5, 1, 1);
    const rows = [{ ...shifted.rows[0], offset: 1 }, shifted.rows[1]];
    assert.throws(
      () => createRecoveryFeasibleSqpArc({ ...shifted, rows, physicalRows: rows }, [1, 0], [0], 1e-9, options, (): undefined => undefined),
      /identical feasible original offsets required/u,
    );
  });
});
