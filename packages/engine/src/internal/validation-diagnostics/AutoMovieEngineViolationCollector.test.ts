import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineViolationCollector } from "./AutoMovieEngineViolationCollector";

describe("AutoMovieEngineViolationCollector", (): void => {
  test("push keeps insertion order, overshoot only when stated and error by default", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    out.push("type", "$a", "first", 1);
    out.push("range", "$b", "second", 2, 0.5, "warning");
    assert.deepEqual(out.items, [
      { kind: "type", path: "$a", expected: "first", value: 1, severity: "error" },
      {
        kind: "range",
        path: "$b",
        expected: "second",
        value: 2,
        overshoot: 0.5,
        severity: "warning",
      },
    ]);
    assert.equal("overshoot" in out.items[0]!, false);
  });

  test("warn files a warning", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    out.warn("range", "$a", "advice", 3, 1);
    assert.deepEqual(out.items, [
      { kind: "range", path: "$a", expected: "advice", value: 3, overshoot: 1, severity: "warning" },
    ]);
  });

  test("range admits both closed bounds and refuses either side", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    out.range("$lo", 0, 0, 1);
    out.range("$hi", 1, 0, 1);
    out.range("$over", 2, 0, 1, "gain");
    out.range("$under", -0.5, 0, 1);
    assert.deepEqual(
      out.items.map(({ path, expected, value }) => [path, expected, value]),
      [
        ["$over", "gain must be within [0, 1], but was 2", 2],
        ["$under", "value must be within [0, 1], but was -0.5", -0.5],
      ],
    );
    const result = out.toValidation();
    assert.ok(!result.success);
    assert.deepEqual(
      result.errors.map(({ reason, fix }) => [reason, fix]),
      [
        ["gain was 2, outside [0, 1]", "Set $over to a value in [0, 1]"],
        ["value was -0.5, outside [0, 1]", "Set $under to a value in [0, 1]"],
      ],
    );
  });

  test("nonEmpty refuses empty and whitespace-only text", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    out.nonEmpty("$a", " x ", "name");
    out.nonEmpty("$b", "", "name");
    out.nonEmpty("$c", " \t\n", "name");
    assert.deepEqual(
      out.items.map(({ kind, path, expected }) => [kind, path, expected]),
      [
        ["type", "$b", "name must be non-empty"],
        ["type", "$c", "name must be non-empty"],
      ],
    );
  });

  test("direction refuses a norm at the minimum or beyond binary64", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    const tiny = { x: 1e-12, y: 0, z: 0 };
    const huge = { x: Number.MAX_VALUE, y: Number.MAX_VALUE, z: 0 };
    out.direction("$ok", { x: 0, y: 2e-12, z: 0 }, "wind");
    out.direction("$tiny", tiny, "wind");
    out.direction("$huge", huge, "wind");
    const expected: string = "wind must have a normalizable length greater than 1e-12";
    assert.deepEqual(
      out.items.map(({ kind, path, expected, value }) => [kind, path, expected, value]),
      [
        ["range", "$tiny", expected, tiny],
        ["range", "$huge", expected, huge],
      ],
    );
  });

  test("positive refuses zero, negatives and a missing value as null", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    out.positive("$a", 1e-300, "mass");
    out.positive("$b", 0, "mass");
    out.positive("$c", -1, "mass");
    out.positive("$d", undefined, "mass");
    assert.deepEqual(
      out.items.map(({ path, expected, value }) => [path, expected, value]),
      [
        ["$b", "mass must be > 0, but was 0", 0],
        ["$c", "mass must be > 0, but was -1", -1],
        ["$d", "mass must be > 0, but was undefined", null],
      ],
    );
  });

  test("unitQuaternion allows a 1e-6 norm deviation and reports a larger one", (): void => {
    const out = new AutoMovieEngineViolationCollector();
    const near = { x: 0, y: 0, z: 0, w: 1 + 5e-7 };
    const far = { x: 0, y: 0, z: 0, w: 2 };
    out.unitQuaternion("$near", near, "rotation");
    out.unitQuaternion("$far", far, "rotation");
    assert.deepEqual(
      out.items.map(({ path, expected, value }) => [path, expected, value]),
      [["$far", "rotation must be a unit quaternion, but its norm was 2", far]],
    );
  });

  test("an error and warning retain their values without sharing mutable collection state", (): void => {
    const collector = new AutoMovieEngineViolationCollector();
    collector.warn("physics", "$input.balance", "support the mass", 3);
    collector.push("range", "$input.angle", "angle must be <= 30", 45, 15);
    const result = collector.toValidation();
    assert.ok(!result.success);
    collector.push("type", "$input.cue", "name a declared cue", "unregistered");
    assert.deepEqual(result.errors.map(({ path, value, overshoot }) => [path, value, overshoot]), [
      ["$input.angle", 45, 15],
    ]);
    assert.deepEqual(result.warnings?.map(({ path, value }) => [path, value]), [
      ["$input.balance", 3],
    ]);
  });
});
