import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieSoftFurnishing } from "@automovie/interface";

import { validateAutoMovieSoftFurnishingDomainOwnership } from "./validateAutoMovieSoftFurnishingDomainOwnership";

function drawing(id: string, domain: string): IAutoMovieSoftFurnishing {
  return {
    id,
    environment: "house",
    space: "room",
    domain,
    kind: "curtain",
    mode: "rest",
    state: null,
    supports: [],
    material: null,
  };
}

test("admits furnishings that each draw their own domain", () => {
  assert.deepEqual(
    validateAutoMovieSoftFurnishingDomainOwnership([drawing("a", "d0"), drawing("b", "d1")]),
    { success: true, value: null },
  );
  assert.deepEqual(validateAutoMovieSoftFurnishingDomainOwnership([]), { success: true, value: null });
});

test("keeps the lowest id per domain and reports the rest at their rows, domains in code-unit order", () => {
  const validation = validateAutoMovieSoftFurnishingDomainOwnership([
    drawing("b", "d1"),
    drawing("a", "d1"),
    drawing("c", "d0"),
    drawing("a", "d0"),
  ]);
  assert.deepEqual(validation, {
    success: false,
    value: null,
    errors: [
      {
        domain: "constraint",
        kind: "type",
        path: "$input.furnishings[2].domain",
        expected: 'soft body domain "d0" is already drawn by furnishing "a"',
        reason: 'soft body domain "d0" is already drawn by furnishing "a"',
        fix: "Use a value for $input.furnishings[2].domain that meets the requirement (soft body domain \"d0\" is already drawn by furnishing \"a\")",
        value: "d0",
        severity: "error",
      },
      {
        domain: "constraint",
        kind: "type",
        path: "$input.furnishings[0].domain",
        expected: 'soft body domain "d1" is already drawn by furnishing "a"',
        reason: 'soft body domain "d1" is already drawn by furnishing "a"',
        fix: "Use a value for $input.furnishings[0].domain that meets the requirement (soft body domain \"d1\" is already drawn by furnishing \"a\")",
        value: "d1",
        severity: "error",
      },
    ],
  });
});

test("orders ids by code unit and ties by source row", () => {
  // "B" (0x42) precedes "a" (0x61); the two "a" rows keep their source order.
  const validation = validateAutoMovieSoftFurnishingDomainOwnership([
    drawing("a", "d"),
    drawing("B", "d"),
    drawing("a", "d"),
  ]);
  assert.deepEqual(
    validation.success ? [] : validation.errors.map((v) => [v.path, v.expected]),
    [
      ["$input.furnishings[0].domain", 'soft body domain "d" is already drawn by furnishing "B"'],
      ["$input.furnishings[2].domain", 'soft body domain "d" is already drawn by furnishing "B"'],
    ],
  );
});
