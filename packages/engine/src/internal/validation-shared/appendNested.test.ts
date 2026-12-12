import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { appendNested } from "./appendNested";

test("retains both severities and locates the correction under the owning record", (): void => {
  const child = new AutoMovieEngineViolationCollector();
  child.warn("physics", "$input.balance", "feet should support the mass", 2);
  child.items.push({
    kind: "range",
    severity: "error",
    path: "$input.angle",
    value: 80,
    expected: "angle must be <= 60",
    reason: "The closed stop was already reached at 60 degrees",
    fix: "Reduce $input.angle to at most 60 degrees",
    overshoot: 20,
    location: { subject: "door", point: { x: 1, y: 2, z: 3 } },
  });

  const parent = new AutoMovieEngineViolationCollector();
  appendNested(
    parent,
    child.toValidation(),
    (path: string): string => path.replace("$input", "$input.models[2]"),
  );
  const checked = parent.toValidation();
  assert.ok(!checked.success);
  assert.deepEqual(checked.errors.map(({ path, expected, overshoot }) => [path, expected, overshoot]), [
    ["$input.models[2].angle", "angle must be <= 60", 20],
  ]);
  assert.deepEqual(
    checked.errors.map(({ reason, fix, location }) => [reason, fix, location]),
    [[
      "The closed stop was already reached at 60 degrees",
      "Reduce $input.models[2].angle to at most 60 degrees",
      { subject: "door", point: { x: 1, y: 2, z: 3 } },
    ]],
  );
  assert.deepEqual(checked.warnings?.map(({ path, expected }) => [path, expected]), [
    ["$input.models[2].balance", "feet should support the mass"],
  ]);
});
