import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieSimplexAtom,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { minimizeSimplexQuadratic } from "./minimizeSimplexQuadratic";

describe("minimizeSimplexQuadratic", () => {
  const budget = { maxIterations: 200, maxEntries: 1000, maxWork: 1_000_000 };

  test("balances two opposite atoms at the origin", () => {
    // ½(λ1 - λ2)² on the simplex is least at λ = (½, ½) with value 0.
    const atoms: IAutoMovieSimplexAtom[] = [
      { indices: [0], values: [1], offset: 0 },
      { indices: [0], values: [-1], offset: 0 },
    ];
    const result = minimizeSimplexQuadratic(1, atoms, 1e-12, budget);
    assert.ok(result.success);
    const found = result.value;
    assert.equal(found.converged, true);
    assert.ok(Math.abs(found.weights[0]! - 0.5) <= 1e-6 && Math.abs(found.objective) <= 1e-12);
  });

  test("finds the nearest point of a segment to the origin", () => {
    // The segment from (2, 0) to (0, 2) is nearest the origin at (1, 1), value 1.
    const atoms: IAutoMovieSimplexAtom[] = [
      { indices: [0], values: [2], offset: 0 },
      { indices: [1], values: [2], offset: 0 },
    ];
    const result = minimizeSimplexQuadratic(2, atoms, 1e-12, budget);
    assert.ok(result.success);
    const found = result.value;
    assert.ok(Math.abs(found.objective - 1) <= 1e-9 && found.gap <= 1e-12);
    assert.ok(Math.abs(found.aggregate[0]! - 1) <= 1e-6 && Math.abs(found.aggregate[1]! - 1) <= 1e-6);
  });

  test("lets the affine offsets choose a vertex", () => {
    // Identical atoms differ only by offset; all mass goes to the cheaper one.
    const atoms: IAutoMovieSimplexAtom[] = [
      { indices: [0], values: [1], offset: 3 },
      { indices: [0], values: [1], offset: 1 },
    ];
    const result = minimizeSimplexQuadratic(1, atoms, 1e-12, budget);
    assert.ok(result.success);
    const found = result.value;
    assert.deepEqual(found.weights, [0, 1]);
    assert.equal(found.objective, 1.5);
  });

  test("charges every reported unit of work to a void observer", (): void => {
    let charged: number = 0;
    const incidental: Pick<IAutoMovieResult.IFailure<null, IAutoMovieConstraintError>, "success"> = { success: false };
    const observe: (work: number) => void = (work: number): typeof incidental => {
      charged += work;
      return incidental;
    };
    const result: ReturnType<typeof AutoMovieEngineMath.minimizeSimplexQuadratic> =
      AutoMovieEngineMath.minimizeSimplexQuadratic(
        1,
        [{ indices: [0], values: [1], offset: 0 }, { indices: [0], values: [-1], offset: 0 }],
        1e-12,
        budget,
        observe,
      );
    assert.ok(result.success);
    assert.equal(charged, result.value.work);
  });

  test("stops at each declined charge and retains the caller's finding", (): void => {
    const atoms: IAutoMovieSimplexAtom[] = [
      { indices: [0], values: [1], offset: 0 },
      { indices: [0], values: [-1], offset: 0 },
    ];
    const error: IAutoMovieConstraintError = {
      domain: "constraint",
      kind: "coverage",
      severity: "error",
      path: "$input.budget",
      value: 0,
      expected: "Work available for the next solver operation",
      reason: "The caller has no budget for this operation",
      fix: "Allocate more work",
    };
    for (const limit of [1, 2, 3, 4, 5]) {
      let pulses: number = 0;
      const result: ReturnType<typeof AutoMovieEngineMath.minimizeSimplexQuadratic<IAutoMovieConstraintError>> =
        AutoMovieEngineMath.minimizeSimplexQuadratic(1, atoms, 1e-12, budget, {
          charge(): IAutoMovieResult<null, IAutoMovieConstraintError> {
            return ++pulses < limit
              ? { success: true, value: null }
              : { success: false, value: null, errors: [error] };
          },
        });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0], error);
      assert.equal(pulses, limit);
    }
  });

  test("refuses unsorted coordinates and nonpositive tolerances", () => {
    assert.throws(() => minimizeSimplexQuadratic(2, [{ indices: [1, 0], values: [1, 1], offset: 0 }], 1e-9, budget));
    assert.throws(() => minimizeSimplexQuadratic(1, [{ indices: [0], values: [1], offset: 0 }], 0, budget));
    assert.throws(() => minimizeSimplexQuadratic(1, [{ indices: [2], values: [1], offset: 0 }], 1e-9, budget));
  });
});
