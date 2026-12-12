import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { normalizeRecoveryImagePoints } from "./normalizeRecoveryImagePoints";

test(
  "normalizeImagePoints centers and scales the square and refuses degenerate populations",
  (): void => {
    const result = requireRecoveryValue(
      normalizeRecoveryImagePoints([
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
      ]),
    );
    assert.ok(
      result.points.every(
        (point: readonly [number, number]): boolean =>
          nclose(Math.abs(point[0]), 1, 1e-15) &&
          nclose(Math.abs(point[1]), 1, 1e-15),
      ) &&
        result.transform.every((value: number, i: number): boolean =>
          nclose(value, [1, 0, -1, 0, 1, -1, 0, 0, 1][i]!, 1e-15),
        ),
      "the normalized square",
    );
    const coincident = normalizeRecoveryImagePoints([[3, 3], [3, 3]]);
    assert.ok(!coincident.success);
    assert.equal(coincident.value, null);
    assert.equal(coincident.errors[0]?.path, "$input.points");
    assert.match(coincident.errors[0]!.reason, /coincident or unrepresentable normalization/);
    const empty = normalizeRecoveryImagePoints([]);
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.match(empty.errors[0]!.reason, /empty point population/);
  },
);
