import assert from "node:assert/strict";
import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";
import { test } from "vitest";

import { humanResultContext } from "./humanResultContext";

/**
 * @evidence contracts/development/common.md#meaningful-documentation Covers preserving independent failures while adding the surrounding anatomical context.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the same composition adapter used by the actual foot and level-cut operations.
 * @evidence contracts/development/testing.md#independent-expectations Two different kinds, paths and values distinguish a retained source refusal from a single synthesized message.
 */
test("adds context while retaining every geometry finding and its input", (): void => {
  const refusal: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> = {
    success: false,
    value: null,
    errors: [
      { domain: "geometry", kind: "measurement", severity: "error", path: "$input.station",
        value: 7, expected: "a station in [0, 6]", reason: "Outside the domain", fix: "Move the station inside the domain" },
      { domain: "geometry", kind: "surface", severity: "error", path: "$input.axis",
        value: [0, 0, 0], expected: "a nonzero axis", reason: "No axis direction", fix: "Supply an axis direction" },
    ],
  };
  const result: typeof refusal = humanResultContext(refusal, "foot");
  assert.deepEqual(result.errors.map(({ kind, path, value, reason }) => [kind, path, value, reason]), [
    ["measurement", "$input.station", 7, "foot: Outside the domain"],
    ["surface", "$input.axis", [0, 0, 0], "foot: No axis direction"],
  ]);
  assert.equal(refusal.errors[0]?.reason, "Outside the domain");
});
