import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionKeyChannels as Channels } from "../../../motion/AutoMovieEngineMotionKeyChannels";
import type { IAutoMovieEngineKernelError } from "../../../motion/IAutoMovieEngineKernelError";
import { prepare } from "./prepare";

describe("prepare", () => {
  test("reads selected demands in order from a frozen shared clock and owns its snapshots", () => {
    const times = [2, 4, 7];
    const values = [0, 4, 1];
    const vectors = values.map((value) => vector(value, 5));
    const after = vector(-1, 0);
    const prepared = accept(prepare({
      times,
      channels: [
        {
          type: "scalar",
          values,
          interpolation: [
            { type: "velocity", velocity: -100, after: 2 },
            { type: "velocity", velocity: 1, after: -1 },
            { type: "velocity", velocity: -1, after: 100 },
          ],
        },
        {
          type: "vector",
          values: vectors,
          interpolation: [
            { type: "velocity", velocity: vector(2, 0) },
            { type: "velocity", velocity: vector(1, 0), after },
            { type: "velocity", velocity: vector(-1, 0) },
          ],
        },
      ],
    }));
    const [scalar, position] = prepared.channels;
    assert.strictEqual(scalar.times, prepared.times);
    assert.strictEqual(position.times, prepared.times);
    assert.ok(Object.isFrozen(prepared.times));
    assert.ok(Object.isFrozen(position.segments[0]!.box.low));

    const first: { channel: 1; demand: "sample" } = { channel: 1, demand: "sample" };
    const read = accept(prepared.prepareRead([
      first,
      { channel: 0, demand: "rate" },
      { channel: 0, demand: "sample" },
      { channel: 1, demand: "value" },
      { channel: 0, demand: "incomingRate" },
      { channel: 1, demand: "sample" },
    ]));
    const readValues = accept(prepared.prepareRead([
      { channel: 1, demand: "value" },
      { channel: 0, demand: "value" },
    ]));
    times[1] = 3;
    values[1] = 100;
    vectors[1]!.z = 100;
    after.x = 100;
    Reflect.set(first, "channel", 0);

    // At 3 s the cubic Hermite midpoint has both a value and a rate of 2.25.
    // After the key at 4 s the second span has constant rate -1.
    for (const [time, value, outgoing, incoming] of [
      [4, 4, -1, 1], [6, 2, -1, -1], [0, 0, 0, 0], [3, 2.25, 2.25, 2.25],
      [7, 1, 0, -1], [2, 0, 2, 0], [9, 1, 0, 0],
    ] as const) {
      const [v, rate, sample, point, previous, duplicate] = read(time);
      close(rate, outgoing);
      close(sample.value, value);
      close(sample.rate, outgoing);
      close(previous, incoming);
      assertVector(point, vector(value, 5));
      assertVector(v.value, vector(value, 5));
      assertVector(v.rate, vector(outgoing, 0));
      assertVector(duplicate.value, vector(value, 5));
      assertVector(duplicate.rate, vector(outgoing, 0));
      v.value.z = 999;
      v.rate.x = 999;
      const [again] = read(time);
      assertVector(again.value, vector(value, 5));
      assertVector(again.rate, vector(outgoing, 0));
      const [pointValue, scalarValue] = readValues(time);
      assertVector(pointValue, vector(value, 5));
      close(scalarValue, value);
      pointValue.z = 999;
      assertVector(readValues(time)[0], vector(value, 5));
    }
  });

  test("holds one-key channels and supports an empty demand list", () => {
    const channels: readonly Channels.IChannel[] = [
      { type: "scalar", values: [4], interpolation: [{ type: "stop" }] },
      { type: "vector", values: [{ x: 1, y: 2, z: 3 }], interpolation: [{ type: "stop" }] },
    ];
    const held = accept(prepare({ times: [8], channels }));
    const read = accept(held.prepareRead([
      { channel: 0, demand: "sample" }, { channel: 1, demand: "sample" },
    ]));
    assert.deepEqual(read(7), [
      { value: 4, rate: 0 },
      { value: { x: 1, y: 2, z: 3 }, rate: { x: 0, y: 0, z: 0 } },
    ]);
    assert.deepEqual(held.channels.map((channel) => channel.segments.length), [0, 0]);
    const empty = accept(prepare({ times: [1, 2], channels: [] }));
    assert.deepEqual(accept(empty.prepareRead([]))(1.5), []);
    for (const index of [-1, 0.5, 2]) {
      const refused = held.prepareRead([{ channel: index, demand: "rate" }]);
      assert.ok(!refused.success);
      assert.equal(refused.errors[0]!.cause, "channel");
      assert.equal(refused.errors[0]!.axis, "selections[0].channel");
      assert.equal(refused.errors[0]!.value, index);
    }
  });

  test("reports the first clock error and the channel with a misaligned key count", () => {
    const wrongClock = prepare({
      times: [3, 3, 2],
      channels: [{ type: "scalar", values: [], interpolation: [] }],
    });
    assert.ok(!wrongClock.success);
    assert.equal(wrongClock.errors[0]!.cause, "times");
    assert.equal(wrongClock.errors[0]!.axis, "times[1]");
    const count = prepare({
      times: [1, 2],
      channels: [{ type: "scalar", values: [1, 2], interpolation: [{ type: "stop" }] }],
    });
    assert.ok(!count.success);
    assert.equal(count.errors[0]!.cause, "count");
    assert.equal(count.errors[0]!.axis, "channels[0].interpolation.length");
    assert.equal(count.errors[0]!.feasible?.minimum, 2);
    assert.equal(count.errors[0]!.feasible?.maximum, 2);
  });

  test("reports each invalid channel in declaration order on a shared valid clock", () => {
    const result = prepare({
      times: [0, 1],
      channels: [
        { type: "scalar", values: [], interpolation: [] },
        { type: "scalar", values: [0, 1], interpolation: [{ type: "velocity", velocity: -1 }, { type: "stop" }] },
      ],
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ cause, path }) => [cause, path]), [
      ["count", "$input.channels[0].values.length"],
      ["count", "$input.channels[0].interpolation.length"],
      ["velocity", "$input.channels[1].interpolation[0].velocity"],
    ]);
  });

  test("retains rotation reads with scalar and vector peak estimation disabled", () => {
    const quarterTurn = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
    const input = {
      times: [2, 4, 7],
      channels: [
        {
          type: "scalar", values: [0, 4, 7],
          interpolation: [{ type: "stop" }, { type: "stop" }, { type: "velocity", velocity: 2 }],
        },
        {
          type: "vector", values: [vector(0, 5), vector(4, 5), vector(7, 5)],
          interpolation: [
            { type: "stop" }, { type: "stop" },
            { type: "velocity", velocity: vector(2, 0) },
          ],
        },
        {
          type: "rotation", values: [{ x: 0, y: 0, z: 0, w: 1 }, quarterTurn, quarterTurn],
          interpolation: [{ type: "stop" }, { type: "stop" }, { type: "stop" }],
        },
      ],
    } as const satisfies Channels.IProps;
    const ordinary = accept(prepare(input));
    const playback = accept(prepare({ ...input, peak: false }));
    const [scalar, position, rotation] = playback.channels;
    for (const [index, peak, bound] of [[0, 15 / 4, 10], [1, 2, 2]] as const) {
      assert.equal(ordinary.channels[0].peak(index), peak);
      close(ordinary.channels[1].peak(index), peak * Math.sqrt(5));
      assert.equal(scalar.peak(index), undefined);
      assert.equal(position.peak(index), undefined);
      assert.equal(scalar.segments[index]!.speedBound, bound);
      close(position.segments[index]!.speedBound, bound * Math.sqrt(5));
    }
    close(rotation.peak(0), 15 * Math.PI / 32);
    assert.equal(scalar.within({ low: 0, high: 7 }).within, true);
    assert.equal(scalar.within({ low: 0, high: 6 }).within, false);
    assertVector(position.segments[0]!.box.low, { x: 0, y: -8, z: 5 });
    assertVector(position.segments[0]!.box.high, { x: 4, y: 0, z: 5 });
    assert.strictEqual(rotation.times, playback.times);

    const read = accept(playback.prepareRead([
      { channel: 1, demand: "sample" },
      { channel: 0, demand: "sample" },
      { channel: 0, demand: "incomingRate" },
      { channel: 1, demand: "incomingRate" },
      { channel: 2, demand: "sample" },
    ]));
    // From 4 s to 7 s, normalized phase u gives value 4 + 3u² and rate 2u.
    for (const [time, value, outgoing, incoming] of [
      [7, 7, 0, 2], [3, 2, 15 / 4, 15 / 4], [1, 0, 0, 0],
      [5.5, 4.75, 1, 1], [8, 7, 0, 0], [4, 4, 0, 0],
    ] as const) {
      const [v, s, sr, vr] = read(time);
      assert.deepEqual(s, { value, rate: outgoing });
      assert.equal(sr, incoming);
      assertVector(v.value, vector(value, 5));
      assertVector(v.rate, vector(outgoing, 0));
      assertVector(vr, vector(incoming, 0));
    }
    const rot = read(3)[4];
    close(rot.value.y, Math.sin(Math.PI / 8));
    close(rot.value.w, Math.cos(Math.PI / 8));
    assertVector(rot.rate, { x: 0, y: 15 * Math.PI / 32, z: 0 });
  });

  test("keeps tangent and finite-certificate refusals when estimates are disabled", () => {
    const inputs: readonly (readonly [Channels.IProps, Channels.RefusalKind, string])[] = [
      [{
        times: [0, 2 ** -1022], peak: false,
        channels: [{
          type: "vector",
          values: [{ x: 0, y: 0, z: 0 }, { x: 0.625, y: 0.625, z: 0 }],
          interpolation: [{ type: "stop" }, { type: "stop" }],
        }],
      }, "domain", "channels[0].values[1]"],
      [{
        times: [0, 1], peak: false,
        channels: [{
          type: "scalar",
          values: [0, 1],
          interpolation: [{ type: "velocity", velocity: -1 }, { type: "stop" }],
        }],
      }, "velocity", "channels[0].interpolation[0].velocity"],
    ];
    for (const [input, type, axis] of inputs) {
      const result = prepare(input);
      assert.ok(!result.success);
      assert.equal(result.errors[0]!.cause, type);
      assert.equal(result.errors[0]!.axis, axis);
    }

    const outgoing = prepare({
      times: [0, 1, 2],
      channels: [{
        type: "scalar",
        values: [0, 1, 0],
        interpolation: [{ type: "stop" }, { type: "velocity", velocity: 2, after: 1 }, { type: "stop" }],
      }],
    });
    assert.ok(!outgoing.success);
    assert.equal(outgoing.errors[0]!.cause, "velocity");
    assert.equal(outgoing.errors[0]!.axis, "channels[0].interpolation[1].after");
    assert.equal(outgoing.errors[0]!.feasible?.minimum, -3);
    assert.equal(outgoing.errors[0]!.feasible?.maximum, 0);
  });

  test("keeps rotation's incoming rate unavailable at a chart cut in a mixed read", () => {
    const from = -135 * Math.PI / 360;
    const right = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
    const prepared = accept(prepare({
      times: [-1, 0, 1, 2],
      channels: [
        {
          type: "rotation",
          values: [
            { x: 0, y: 0, z: Math.sin(from), w: Math.cos(from) },
            { x: 0, y: 0, z: 0, w: 1 },
            right,
            { x: 0, y: 0, z: 1, w: 0 },
          ],
          interpolation: [{ type: "stop" }, { type: "pass" }, { type: "stop" }, { type: "stop" }],
        },
        {
          type: "scalar",
          values: [4, 4, 4, 4],
          interpolation: [{ type: "stop" }, { type: "stop" }, { type: "stop" }, { type: "stop" }],
        },
      ],
    }));
    const read = accept(prepared.prepareRead([
      { channel: 0, demand: "incomingRate" },
      { channel: 1, demand: "value" },
      { channel: 0, demand: "sample" },
    ]));
    const [incoming, constant, sample] = read(1);
    assert.equal(incoming, undefined);
    assert.equal(constant, 4);
    close(sample.value.z, Math.SQRT1_2);
    close(sample.value.w, Math.SQRT1_2);
    assertVector(sample.rate, { x: 0, y: 0, z: 0 });
  });

  test("holds a constant orientation at rest across opposite quaternion signs", () => {
    const turn: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
    const prepared = accept(prepare({
      times: [2, 3, 7],
      channels: [{
        type: "rotation",
        values: [turn, { ...turn, y: -turn.y, w: -turn.w }, turn],
        interpolation: [{ type: "pass" }, { type: "pass" }, { type: "pass" }],
      }],
    }));
    const [channel] = prepared.channels;
    const read = accept(prepared.prepareRead([
      { channel: 0, demand: "sample" }, { channel: 0, demand: "incomingRate" },
    ]));
    const zero = { x: 0, y: 0, z: 0 };
    for (const time of [6, 3, 2.25, 7]) {
      const [sample, incoming] = read(time);
      close(sample.value.y, turn.y);
      close(sample.value.w, turn.w);
      assertVector(sample.rate, zero);
      assertVector(incoming, zero);
    }
    assert.deepEqual(channel.segments.map((segment) => segment.speedBound), [0, 0]);
    assert.deepEqual([channel.peak(0), channel.peak(1)], [0, 0]);
  });
});

function accept<T>(result: IAutoMovieResult<T, IAutoMovieEngineKernelError<string>, null>): T {
  assert.ok(result.success && result.value !== null);
  return result.value;
}

function vector(x: number, z: number): IAutoMovieVector3 {
  return { x, y: -2 * x, z };
}

function close(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) <= 1e-12,
    `expected ${actual} within 1e-12 of ${expected}`);
}

function assertVector(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(actual !== undefined);
  close(actual.x, expected.x);
  close(actual.y, expected.y);
  close(actual.z, expected.z);
}
