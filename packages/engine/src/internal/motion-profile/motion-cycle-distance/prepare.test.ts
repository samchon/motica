import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionCycle, IAutoMovieSpeedProfile } from "@automovie/interface";

import { prepare } from "./prepare";

function profile(phases: IAutoMovieSpeedProfile.IPhase[]): IAutoMovieSpeedProfile.IProfile {
  return {
    phases,
    stretches: [],
    start: phases[0]?.start ?? 0,
    end: phases.at(-1)?.end ?? 0,
    length: 0,
    peak: 0,
    at: (): IAutoMovieSpeedProfile.IState => ({ distance: 0, speed: 0, acceleration: 0 }),
    when: (): number => 0,
  };
}

const strides: IAutoMovieMotionCycle.IStride[] = [
  { speed: 0, length: 1 },
  { speed: 2, length: 2 },
];

describe("prepare", () => {
  test("chains each phase's turns from the turns completed before it", () => {
    const result: ReturnType<typeof prepare> = prepare(
      profile([
        { start: 0, end: 2, from: 0, to: 2, speed: 0, acceleration: 1, anchor: "start", stretch: 0 },
        { start: 2, end: 4, from: 2, to: 6, speed: 2, acceleration: 0, anchor: "start", stretch: 0 },
      ]),
      strides,
    );
    assert.ok(result.success);
    const prepared = result.value;
    // Rise on L = 1 + v / 2 from 0 to 2 m/s at 1 m/s^2: 2 [v - 2 ln(1 + v / 2)] = 4 - 4 ln 2.
    const rise: number = 4 - 4 * Math.LN2;
    assert.ok(Math.abs(prepared.phases[0]!.after - rise) < 1e-15);
    assert.equal(prepared.phases[1]!.before, prepared.phases[0]!.after);
    // Cruise at 2 m/s on a 2 m stride for 2 s: 2 turns.
    assert.ok(Math.abs(prepared.total - (rise + 2)) < 1e-15);
    assert.equal(prepared.length(1), 1.5);
  });

  test("keeps the latest phase end for a cruise that ends before the phase ahead by rounding", () => {
    const result: ReturnType<typeof prepare> = prepare(
      profile([
        { start: 0, end: 2, from: 0, to: 2, speed: 0, acceleration: 1, anchor: "start", stretch: 0 },
        { start: 2, end: 2 - 1e-15, from: 2, to: 2, speed: 2, acceleration: 0, anchor: "start", stretch: 1 },
      ]),
      strides,
    );
    assert.ok(result.success);
    assert.equal(result.value.phases[1]!.end, 2);
  });

  test("totals nothing without a phase", () => {
    const result: ReturnType<typeof prepare> = prepare(profile([]), strides);
    assert.ok(result.success);
    assert.equal(result.value.total, 0);
  });

  test("refuses an empty table, a row without positive length or with negative speed, and a speed that does not increase", () => {
    const cases = [
      { rows: [], cause: "stride-table", path: "$input.strides", reason: /stride table is empty/ },
      { rows: [{ speed: 0, length: 0 }], cause: "stride-length", path: "$input.strides[0].length", reason: /row 0 needs a positive length/ },
      { rows: [{ speed: -1, length: 1 }], cause: "stride-speed", path: "$input.strides[0].speed", reason: /row 0 needs a speed of at least 0/ },
      { rows: [{ speed: 1, length: 1 }, { speed: 1, length: 2 }], cause: "stride-speed", path: "$input.strides[1].speed", reason: /row 1's speed does not increase/ },
    ];
    for (const { rows, cause, path, reason } of cases) {
      const result: ReturnType<typeof prepare> = prepare(profile([]), rows);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0]?.cause, cause);
      assert.equal(result.errors[0]?.path, path);
      assert.match(result.errors[0]!.reason, reason);
    }
  });
});
