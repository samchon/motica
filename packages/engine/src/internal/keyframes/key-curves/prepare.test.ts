import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieEngineMotionKeyCurve as Curve } from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { prepare } from "./prepare";

describe("prepare", () => {
  test("reads authored keys in any order and holds the ends with zero outside rate", () => {
    const curve = accept(prepare([
      { type: "stop", time: 0, value: 0 },
      { type: "stop", time: 2, value: 10 },
    ]));
    for (const [time, value, rate] of [
      [4, 10, 0], [0.5, 265 / 256, 675 / 128], [2, 10, 0],
      [1, 5, 75 / 8], [-1, 0, 0], [0, 0, 0],
    ] as const) {
      const sample = curve.sample(time);
      close(sample.value, value);
      close(sample.rate, rate);
    }
    assert.equal(curve.rateBefore(2), 0);
  });

  test("keeps independent incoming and outgoing rates on a velocity key", () => {
    const curve = accept(prepare([
      { type: "stop", time: 0, value: 0 },
      { type: "velocity", time: 1, value: 1, velocity: 3, after: 1 },
      { type: "stop", time: 2, value: 2 },
    ]));
    assert.deepEqual(curve.sample(1), { value: 1, rate: 1 });
    assert.equal(curve.rateBefore(1), 3);
    close(curve.at(0.5), 1 / 8);
    close(curve.at(1.5), 13 / 8);
    const smooth = accept(prepare([
      { type: "stop", time: 0, value: 0 },
      { type: "velocity", time: 1, value: 1, velocity: 3 },
      { type: "stop", time: 2, value: 4 },
    ]));
    assert.equal(smooth.rate(1), 3);
    close(smooth.at(1.5), 23 / 8);
  });

  test("limits pass tangents on monotone spans and leaves repeated values flat", () => {
    const monotone = accept(prepare(passKeys([0, 0.1, 1])));
    close(monotone.at(0.5), 1 / 80);
    for (const time of [0.25, 0.75, 1.25, 1.75])
      assert.ok(monotone.rate(time) >= 0, `rate at ${time}`);
    const flat = accept(prepare(passKeys([0, 1, 1, 1, 2])));
    assert.deepEqual([2.5, 1.5, 2].map(flat.sample), [
      { value: 1, rate: 0 }, { value: 1, rate: 0 }, { value: 1, rate: 0 },
    ]);
  });

  test("unwraps the short angular arc and uses a positive half-turn tie", () => {
    const crossing = accept(prepare(passKeys([170, -170]), { angle: true }));
    close(crossing.at(0.5), 180);
    const keys: readonly Curve.IKey[] = [
      { type: "stop", time: 0, value: 0 },
      { type: "stop", time: 1, value: -180 },
      { type: "stop", time: 2, value: 720 },
    ];
    const wrapped = accept(prepare(keys, { angle: true }));
    assert.deepEqual([wrapped.at(1), wrapped.at(2), accept(prepare(keys)).at(2)],
      [180, 360, 720]);
  });

  test("identifies the first unusable key clock", () => {
    const first = { type: "pass", time: 1, value: 0 } as const;
    for (const [keys, axis] of [
      [[], "keys.length"],
      [[first, { ...first, value: 1 }], "keys[1].time"],
      [[first, { ...first, time: 0 }], "keys[1].time"],
    ] as const) {
      const result = prepare(keys);
      assert.ok(!result.success);
      assert.equal(result.type, "times");
      assert.equal(result.axis, axis);
    }
  });

  test("reports a feasible tangent interval and requires zero across opposing slopes", () => {
    const first = { type: "stop", time: 0, value: 0 } as const;
    const middle = { type: "velocity", time: 1, value: 1, velocity: 2 } as const;
    const last = { type: "stop", time: 2, value: 0 } as const;
    for (const [keys, maximum] of [
      [[first, { ...middle, velocity: 4 }], 3],
      [[first, middle, last], 0],
    ] as const) {
      const result = prepare(keys);
      assert.ok(!result.success);
      assert.equal(result.type, "velocity");
      assert.equal(result.axis, "keys[1].velocity");
      assert.equal(result.value, keys[1].velocity);
      assert.equal(result.feasible?.minimum, 0);
      assert.equal(result.feasible?.maximum, maximum);
    }
    const cut = accept(prepare([first, { ...middle, after: -1 }, last]));
    assert.equal(cut.rateBefore(1), 2);
    assert.equal(cut.rate(1), -1);
  });

  test("accepts the exact tangent boundary and rejects the adjacent impossible double", () => {
    const tangents = (outgoing: number, incoming: number) => prepare([
      { type: "velocity", time: 0, value: 0, velocity: -999, after: outgoing },
      { type: "velocity", time: 1, value: 1, velocity: incoming, after: -999 },
    ]);
    const boundary = accept(tangents(1, 4));
    assert.equal(boundary.rate(0), 1);
    assert.equal(boundary.rateBefore(1), 4);
    const repairable = tangents(0, 4);
    assert.ok(!repairable.success);
    assert.equal(repairable.axis, "keys[0].after");
    assert.equal(repairable.feasible?.minimum, 1);
    assert.equal(repairable.feasible?.maximum, 1);
    const impossible = tangents(1, 4 + 2 ** -50);
    assert.ok(!impossible.success);
    assert.equal(impossible.feasible, null);
  });

  test("refines a conservative position bound independently of the speed bound", () => {
    const curve = accept(prepare([
      { type: "velocity", time: 0, value: 0, velocity: 4 },
      { type: "velocity", time: 1, value: 1, velocity: 1 },
    ]));
    const segment = curve.segments[0]!;
    assert.equal(segment.range.low, 0);
    assert.ok(segment.range.high >= 4 / 3);
    assert.ok(segment.speedBound >= 4);
    assert.equal(curve.rate(0), 4);
    assert.equal(curve.rateBefore(1), 1);
    // The endpoint tangents give p(t) = 4t - 6t² + 3t³.
    close(curve.at(0.25), 43 / 64);
    close(curve.rate(0.25), 25 / 16);
    const proof = curve.within({ low: 0, high: 1 });
    assert.equal(proof.within, true);
    assert.deepEqual(proof.segments, [true]);
    const held = accept(prepare([{ type: "stop", time: 0, value: 1 }]));
    assert.equal(held.within({ low: 1, high: 1 }).within, true);
    assert.equal(held.within({ low: 0, high: 0.5 }).within, false);
    assert.equal(held.within({ low: 2, high: 1 }).within, false);
  });

  test("returns an off-grid analytic peak and refuses invalid peak indices", () => {
    // The prescribed rate is 2 - (t - 0.37)^2. Its integral sets the end key.
    const curve = accept(prepare([
      { type: "velocity", time: 0, value: 0, velocity: 1.8631 },
      { type: "velocity", time: 1, value: 2 - 1 / 3 + 0.37 - 0.37 ** 2, velocity: 1.6031 },
    ]));
    close(curve.peak(0), 2, 2e-12);
    for (const index of [-1, 0.5, 1]) assert.equal(curve.peak(index), undefined);
    assert.equal(accept(prepare(passKeys([3, 3]))).peak(0), 0);
    assert.equal(accept(prepare([
      { type: "stop", time: 0, value: 0 },
      { type: "stop", time: 2, value: -4 },
    ])).peak(0), 15 / 4);
  });

  test("retains subnormal peaks and the exact keys of a large clock", () => {
    const tiny = Number.MIN_VALUE;
    for (const [end, value, peak] of [[tiny, tiny, 15 / 8], [1, 8 * tiny, 15 * tiny]] as const) {
      const curve = accept(prepare([
        { type: "stop", time: 0, value: 0 },
        { type: "stop", time: end, value },
      ]));
      assert.equal(curve.peak(0), peak);
    }
    const anchor = 2 ** 53;
    const wide = accept(prepare([
      { type: "stop", time: anchor, value: 0 },
      { type: "stop", time: anchor + 2, value: 4 },
      { type: "stop", time: anchor + 6, value: 0 },
    ]));
    assert.deepEqual([wide.at(anchor + 2), wide.at(anchor + 4)], [4, 2]);
    assert.deepEqual([wide.peak(0), wide.peak(1)], [15 / 4, 15 / 8]);
  });

  test("can omit only the peak estimate from a scalar span", () => {
    const keys: readonly Curve.IKey[] = [
      { type: "velocity", time: 0, value: 0, velocity: 1 },
      { type: "velocity", time: 1, value: 2, velocity: 3 },
    ];
    const curve = accept(prepare(keys, { peak: false }));
    assert.equal(accept(prepare(keys)).peak(0), 3);
    assert.equal(curve.peak(0), undefined);
    // The authored values and tangents describe t + t².
    const { value, rate } = curve.sample(0.5);
    close(value, 0.75, 1e-14);
    close(rate, 2, 1e-14);
    close(curve.segments[0]!.speedBound, 3, 1e-14);
    assert.equal(curve.within({ low: 0, high: 2 }).within, true);
  });

  test("compiles spline keys and tangents once across N=10 vs N=200 shuffled and interleaved samples", () => {
    let timeReads: number = 0;
    let valueReads: number = 0;
    const raw: readonly { readonly time: number; readonly value: number }[] = [
      { time: 0, value: 0 },
      { time: 1, value: 2 },
      { time: 2.5, value: 5 },
      { time: 4, value: 3 },
      { time: 6, value: 8 },
    ];
    const keys: Curve.IKey[] = raw.map(
      (entry): Curve.IKey => ({
        type: "pass",
        get time(): number {
          ++timeReads;
          return entry.time;
        },
        get value(): number {
          ++valueReads;
          return entry.value;
        },
      }),
    );
    const first = accept(prepare(keys));
    const second = accept(prepare(keys));
    const preparedTimeReads: number = timeReads;
    const preparedValueReads: number = valueReads;
    assert.ok(preparedTimeReads > 0);
    assert.ok(preparedValueReads > 0);

    for (const samples of [10, 200]) {
      for (let k: number = 0; k < samples; ++k) {
        const t: number = (((k * 43) % samples) / samples) * 6;
        const a = first.sample(t);
        const b = second.sample(6 - t);
        close(first.at(t), a.value);
        close(first.rate(t), a.rate);
        close(second.at(6 - t), b.value);
      }
    }
    assert.equal(timeReads, preparedTimeReads);
    assert.equal(valueReads, preparedValueReads);
  });
});


function accept<T>(
  result: IAutoMovieResult.ISuccess<T, never> | IKernelRefusal,
): T {
  assert.ok(result.success);
  return result.value;
}

function passKeys(values: readonly number[]): Curve.IKey[] {
  return values.map((value, time): Curve.IKey => ({ type: "pass", time, value }));
}

function close(actual: number | undefined, expected: number, tolerance = 1e-12): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) <= tolerance,
    `expected ${actual} within ${tolerance} of ${expected}`);
}
