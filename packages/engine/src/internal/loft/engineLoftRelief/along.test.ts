import assert from "node:assert/strict";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type { IAutoMovieLoftRelief } from "@automovie/interface";

import { along } from "./along";

const relief: IAutoMovieLoftRelief = {
  name: "ridge",
  stations: { start: 10, end: 30 },
  phases: { start: 0, end: 1 },
  axis: [1, 0, 0],
  turn: [0, 0, 1],
  rows: 4,
  columns: 4,
  heights: new Array<number>(16).fill(0),
};

function close(actual: readonly number[], expected: readonly number[]): void {
  actual.forEach((value: number, index: number): void =>
    assert.ok(Math.abs(value - expected[index]!) <= 1e-12, `${index}: ${value}`),
  );
}

describe("along", () => {
  test("follows the phase-turned axis without a direction field", () => {
    close(requireGeometryValue(along(relief, 20, 0.75)), [Math.cos(0.25), 0, Math.sin(0.25)]);
  });

  test("follows the declared direction field when one is present", () => {
    const angle: number = -0.6;
    close(
      requireGeometryValue(along({ ...relief, bearing: { turn: new Array<number>(16).fill(angle) } }, 20, 0.75)),
      [Math.cos(angle), 0, Math.sin(angle)],
    );
  });
});
