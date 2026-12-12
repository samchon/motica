import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstraintViolation } from "@automovie/interface";

import { toValidation } from "./toValidation";

const ANGLE: IAutoMovieConstraintViolation = {
  kind: "range",
  path: "$input.angle",
  expected: "angle must be within [0, 30]",
  value: 45,
  overshoot: 15,
  severity: "error",
};
const MARKER: IAutoMovieConstraintViolation = {
  kind: "type",
  path: "$input.marker",
  expected: "marker must name a declared cue",
  value: "unknown",
  severity: "error",
};
const GRAVITY: IAutoMovieConstraintViolation = {
  kind: "physics",
  path: "$input.gravity",
  expected: "base should support the contact",
  value: 3,
  severity: "warning",
};

describe("toValidation", (): void => {
  test("warning-only admission realizes its requested data once", (): void => {
    const requested: { seconds: number } = { seconds: 2 };
    let realized: number = 0;
    const result = toValidation([GRAVITY], (): typeof requested => {
      ++realized;
      return requested;
    });
    assert.ok(result.success);
    assert.equal(result.value, requested);
    assert.equal(realized, 1);
    assert.deepEqual(result.warnings?.map(({ path, severity }) => [path, severity]), [
      ["$input.gravity", "warning"],
    ]);
  });

  test("independent errors stop realization while preserving advisory evidence", (): void => {
    const result = toValidation([GRAVITY, ANGLE, MARKER], (): never => {
      throw new Error("A refused artifact must never be realized");
    });
    assert.ok(!result.success);
    assert.equal("data" in result, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ domain, path, value, overshoot }) => [domain, path, value, overshoot]), [
      ["constraint", "$input.angle", 45, 15],
      ["constraint", "$input.marker", "unknown", undefined],
    ]);
    assert.deepEqual(result.warnings?.map(({ path, severity }) => [path, severity]), [
      ["$input.gravity", "warning"],
    ]);
  });
});
