import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { detectSupportToppling } from "./detectSupportToppling";

const SQUARE: IAutoMovieVector3[] = [
  { x: -1, y: 0, z: -1 },
  { x: 1, y: 0, z: -1 },
  { x: 1, y: 0, z: 1 },
  { x: -1, y: 0, z: 1 },
];

describe("detectSupportToppling", (): void => {
  test("a center inside the hull, or within the margin past it, stays put", (): void => {
    for (const x of [0, 1.01])
      assert.deepEqual(
        detectSupportToppling({ centerOfMass: { x, y: 1, z: 0 }, support: SQUARE }),
        { validation: { success: true, value: null }, events: [], toppling: null },
      );
  });

  test("an overhang warns and tips about the nearest edge, away from the hull", (): void => {
    const result = detectSupportToppling({
      node: "crate",
      centerOfMass: { x: 1.5, y: 2, z: 0.25 },
      support: SQUARE,
      margin: 0.1,
    });
    assert.equal(result.validation.success, true);
    assert.deepEqual(
      result.validation.success ? result.validation.warnings?.map(({ kind, path, expected }) => [kind, path, expected]) : [],
      [["physics", "$input.support.overshoot", "object \"crate\" center of mass overhangs its support by 0.4m and would topple"]],
    );
    assert.deepEqual(result.events.map(({ kind, actor, point }) => [kind, actor, point]), [
      ["fall", "crate", { x: 1, y: 2, z: 0.25 }],
    ]);
    assert.deepEqual(result.toppling?.fallDirection, { x: 1, y: 0, z: 0 });
    assert.ok(Math.abs((result.toppling?.overshoot ?? 0) - 0.4) < 1e-12);
    assert.deepEqual(
      [result.toppling?.tipEdgeStart.x, result.toppling?.tipEdgeEnd.x],
      [1, 1],
    );
  });

  test("a declared physics intent keeps the event and drops the warning and tip", (): void => {
    const result = detectSupportToppling({
      centerOfMass: { x: 3, y: 0, z: 0 },
      support: SQUARE,
      physicsIntent: "pushed over on cue",
    });
    assert.deepEqual([result.validation, result.toppling, result.events.length], [{ success: true, value: null }, null, 1]);
  });

  test("no support points and a negative margin are refused before any hull", (): void => {
    assert.deepEqual(
      detectSupportToppling({ centerOfMass: { x: 0, y: 0, z: 0 }, support: [], path: "$p" }).validation,
      {
        success: false,
        value: null,
        errors: [{
          domain: "constraint",
          kind: "type",
          path: "$p.support",
          expected: "support must contain at least one contact point",
          reason: "support must contain at least one contact point",
          fix: "Use a value for $p.support that meets the requirement (support must contain at least one contact point)",
          value: [],
          severity: "error",
        }],
      },
    );
    const negative = detectSupportToppling({ centerOfMass: { x: 0, y: 0, z: 0 }, support: SQUARE, margin: -1 });
    assert.deepEqual(
      negative.validation.success ? [] : negative.validation.errors.map(({ path }) => path),
      ["$input.margin"],
    );
  });
});
