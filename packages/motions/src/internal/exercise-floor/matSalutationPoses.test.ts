import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError } from "@automovie/interface";

import { matSalutationPoses } from "./matSalutationPoses";

test("free joints cannot supply the eleven required endpoints of the salutation", (): void => {
  const result: ReturnType<typeof matSalutationPoses> = matSalutationPoses({ joints: {} });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): unknown => error.value), [
    "leftUpperArm", "rightUpperArm", "spine", "chest", "neck",
    "leftUpperLeg", "rightUpperLeg", "leftUpperLeg", "rightUpperLeg", "spine", "chest",
  ]);
  for (const error of result.errors) {
    assert.equal(error.kind, "parameter");
    assert.equal(error.path, "body");
  }
});
