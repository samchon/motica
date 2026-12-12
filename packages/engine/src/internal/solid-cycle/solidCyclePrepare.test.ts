import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidCyclePrepare } from "./solidCyclePrepare";
import { solidCycleRead } from "./solidCycleRead";

describe("solidCyclePrepare", () => {
  test("answers every point as the unprepared reading does", () => {
    const along: NonNullable<Parameters<typeof solidCyclePrepare>[0]["along"]> =
      (v: number) => ({ success: true, value: 1 + (v * v) / 2 });
    const cycles = [
      { kind: "hole" as const, chart: [[1, 1], [2, 1], [2, 2], [1, 2]] as [number, number][] },
      { kind: "island" as const, chart: [[1, 1], [2, 1], [2, 2], [1, 2]] as [number, number][] },
      { kind: "start" as const, chart: [[1, 0], [3, 2], [9, 4]] as [number, number][], along },
      { kind: "end" as const, chart: [[1, 0], [1, 2], [1, 4]] as [number, number][] },
    ];
    for (const cycle of cycles)
      for (const period of [6, undefined]) {
        const kept = requireGeometryValue(solidCyclePrepare(cycle, period));
        for (let u: number = -0.5; u <= 3; u += 0.25)
          for (let v: number = -7; v <= 13; v += 0.75)
            assert.equal(requireGeometryValue(kept(u, v)), requireGeometryValue(solidCycleRead(cycle, u, v, period)), `${cycle.kind} ${period} ${u} ${v}`);
      }
  });
});
