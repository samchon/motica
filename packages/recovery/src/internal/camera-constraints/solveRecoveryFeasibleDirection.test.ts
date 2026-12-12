import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSimplexAtom } from "@automovie/interface";

import { solveRecoveryFeasibleDirection } from "./solveRecoveryFeasibleDirection";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("solveRecoveryFeasibleDirection", (): void => {
  test("solves the simplex dual and refuses an objective offset", (): void => {
    // The independent one-dimensional simplex solution gives the known
    // primal direction without reusing the solver.

    const rows: IAutoMovieSimplexAtom[] = [
      { indices: [0], values: [-1], offset: 0 },
      { indices: [0], values: [1], offset: 1 },
    ];
    const budget = { maxIterations: 10000, maxEntries: 100000, maxWork: 1e8 };
    const direction: NonNullable<ReturnType<typeof solveRecoveryFeasibleDirection>["value"]> =
      requireRecoveryValue(solveRecoveryFeasibleDirection(1, rows, 1e-16, budget));
    assert.equal(
      direction.step.length === 1 && nclose(direction.step[0], 0.5, 1e-6),
      true,
      "the step",
    );
    assert.equal(
      direction.multipliers.length === 2 &&
        nclose(direction.multipliers[0], 0.75, 1e-6) &&
        nclose(direction.multipliers[1], 0.25, 1e-6),
      true,
      "the multipliers",
    );
    assert.throws(
      (): unknown =>
        solveRecoveryFeasibleDirection(
          1,
          [{ indices: [0], values: [-1], offset: 1 }, rows[1]],
          1e-16,
          budget,
        ),
      "an objective with an offset",
    );
  });
});
