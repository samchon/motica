import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { searchBracketedCrossing } from "./searchBracketedCrossing";

test("a declined crossing probe retains both end warnings and stops the search", (): void => {
  const error: IAutoMovieConstraintError = {
    domain: "constraint", kind: "range", severity: "error",
    path: "clearance", value: 0.5, expected: "A readable surface.",
    reason: "The surface is absent.", fix: "Provide a surface at the crossing.",
  };
  const times: number[] = [];
  const search: ReturnType<typeof searchBracketedCrossing<IAutoMovieConstraintError>> =
    searchBracketedCrossing({
      low: 0,
      high: 1,
      tolerance: 1e-6,
      past: (value: number): boolean => value >= 0,
      f(t: number): IAutoMovieResult<number, IAutoMovieConstraintError, null> {
        times.push(t);
        if (t === 0.5) return { success: false, value: null, errors: [error] };
        return {
          success: true,
          value: t - 0.5,
          warnings: [{ ...error, value: t, severity: "warning" }],
        };
      },
    });
  assert.ok(!search.success);
  assert.equal(search.value, null);
  assert.equal(search.errors[0], error);
  assert.deepEqual(times, [0, 1, 0.5]);
  assert.deepEqual(search.warnings?.map((warning: IAutoMovieConstraintError): unknown => warning.value), [0, 1]);
});
