import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineMotionKeyCurve as Curve } from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { prepareRotation } from "./prepareRotation";

describe("prepareRotation", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 } satisfies IAutoMovieQuaternion;
  const quarterX = { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 };
  const quarterY = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
  const afterX = { x: 0.5, y: 0.5, z: 0.5, w: 0.5 };

  test("turns stop keys along the short arc with parent-frame rates and a peak", () => {
    for (const [from, to, expected] of [
      [identity, quarterY, xyz(0, 15 * Math.PI / 16)],
      [identity, { x: 0, y: 200 / 10001, z: 0, w: 9999 / 10001 }, xyz(0, 0.075)],
      [identity, { x: 0, y: -1, z: 0, w: 0 }, xyz(0, -15 * Math.PI / 8)],
      [identity, { ...identity, w: -1 }, xyz(0, 0)],
      [quarterX, afterX, xyz(0, 0, 15 * Math.PI / 16)],
    ] as const) {
      const curve = rotation("stop", from, to);
      const speed = Math.hypot(expected.x, expected.y, expected.z);
      assertVector(curve.rate(0.5), expected);
      close(curve.peak(0), speed, 2e-12);
      assert.ok(curve.segments[0]!.speedBound! + 2e-12 >= speed);
      assertVector(curve.rate(0), xyz(0, 0));
      assertVector(curve.rateBefore(1), xyz(0, 0));
    }
    const pose = rotation("stop", identity, quarterY).at(0.5);
    assertQuaternion(pose, { x: 0, y: Math.sin(Math.PI / 8), z: 0, w: Math.cos(Math.PI / 8) });
  });

  test("places two pass keys on a smoothstep in the parent's rotation frame", () => {
    const curve = rotation("pass", quarterX, afterX, 4);
    const peak = 3 * Math.PI / 16;
    for (const [u, share, rate] of [
      [0, 0, 0], [1 / 4, 5 / 32, 9 * Math.PI / 64],
      [1 / 2, 1 / 2, peak], [1, 1, 0],
    ] as const) {
      const c = Math.cos(Math.PI / 4 * share) * Math.SQRT1_2;
      const s = Math.sin(Math.PI / 4 * share) * Math.SQRT1_2;
      assertQuaternion(curve.at(4 * u), { x: c, y: s, z: s, w: c });
      assertVector(curve.rate(4 * u), xyz(0, 0, rate));
    }
    close(curve.peak(0), peak, 2e-14);
    assert.ok(curve.segments[0]!.speedBound! >= peak);
    assertVector(curve.rateBefore(4), xyz(0, 0));
  });

  test("preserves signed short chords and exact half-turns for pass keys", () => {
    for (const [angle, sign] of [[0.02, -1], [Math.PI - 2 ** -35, -1], [-Math.PI, 1]] as const) {
      const curve = rotation("pass", identity, {
        x: 0, y: sign * Math.sin(angle / 2), z: 0,
        w: angle === -Math.PI ? 0 : sign * Math.cos(angle / 2),
      });
      const halfAngle = 5 * angle / 64;
      assertQuaternion(curve.at(0.25), { x: 0, y: Math.sin(halfAngle), z: 0, w: Math.cos(halfAngle) });
      assertVector(curve.rate(0.5), xyz(0, 1.5 * angle));
      close(curve.peak(0), 1.5 * Math.abs(angle), 2e-14);
      assert.ok(curve.segments[0]!.speedBound! >= 1.5 * Math.abs(angle));
    }
    const held = rotation("pass", identity, { ...identity, w: -1 });
    assertVector(held.rate(0.5), xyz(0, 0));
    assert.equal(held.peak(0), 0);
    assert.equal(held.segments[0]!.speedBound, 0);
  });

  test("reads orientation when a subnormal span makes its rate unrepresentable", () => {
    const seconds = 8 * Number.MIN_VALUE;
    const tiny = rotation("pass", identity, { ...identity, x: Number.MIN_VALUE }, seconds);
    assert.equal(tiny.rate(seconds / 2)?.x, 3 / 8);
    assert.equal(tiny.peak(0), 3 / 8);
    assert.equal(tiny.segments[0]!.speedBound, 3 / 8);
    for (const type of ["stop", "pass"] as const) {
      const curve = rotation(type, identity, quarterX, seconds);
      const middle = curve.at(seconds / 2);
      close(middle.x, Math.sin(Math.PI / 8), 2e-14);
      assert.equal(curve.rate(seconds / 2), undefined);
      assert.equal(curve.peak(0), undefined);
      assert.equal(curve.segments[0]!.speedBound, undefined);
      assertVector(curve.rate(0), xyz(0, 0));
      assertVector(curve.rateBefore(seconds), xyz(0, 0));
    }
  });

  test("withholds rotation rates and bounds across a chart discontinuity", () => {
    const from = -135 * Math.PI / 360;
    const curve = accept(prepareRotation([
      { type: "stop", time: -1, value: { x: 0, y: 0, z: Math.sin(from), w: Math.cos(from) } },
      { type: "pass", time: 0, value: identity },
      { type: "stop", time: 1, value: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 } },
    ]));
    const angle = ({ z, w }: IAutoMovieQuaternion): number => 2 * Math.atan2(z, w);
    // The two branches on either side of the cut are 22.5 degrees apart.
    close(angle(curve.at(0.50000001)) - angle(curve.at(0.49999999)), -Math.PI / 8, 2e-6);
    assert.equal(curve.rate(0.5), undefined);
    assert.equal(curve.rateBefore(1), undefined);
    assertVector(curve.rate(1), xyz(0, 0));
    assert.equal(curve.peak(1), undefined);
    assert.equal(curve.segments[1]!.speedBound, undefined);

    // The exact dot is -2^-55, even though the floating-point chart test ties.
    const tie = rotation("pass", afterX, { x: 0.5 - 2 ** -54, y: 0.5, z: -0.5, w: -0.5 });
    const { x, y, z, w } = tie.at(0.5);
    close(Math.hypot(x, y, z, w), 1, 2e-14);
    assert.equal(tie.rate(0.5), undefined);
    assert.equal(tie.peak(0), undefined);
    assert.equal(tie.segments[0]!.speedBound, undefined);
  });

  test("refuses general cubic weights that overflow", () => {
    const result = prepareRotation([
      { type: "pass", time: 0, value: identity },
      { type: "pass", time: Number.MIN_VALUE, value: quarterX },
      { type: "pass", time: 1, value: afterX },
    ]);
    assert.ok(!result.success);
    assert.equal(result.type, "domain");
    assert.equal(result.axis, "keys[2].value");
  });
});

function accept<T>(
  result: IAutoMovieResult.ISuccess<T, never> | IKernelRefusal,
): T {
  assert.ok(result.success);
  return result.value;
}

function rotation(
  type: "stop" | "pass",
  from: IAutoMovieQuaternion,
  to: IAutoMovieQuaternion,
  seconds = 1,
): Curve.IPreparedRotation {
  return accept(prepareRotation([
    { type, time: 0, value: from },
    { type, time: seconds, value: to },
  ]));
}

function assertVector(
  value: IAutoMovieVector3 | undefined,
  expected: IAutoMovieVector3,
  tolerance = 2e-12,
): void {
  assert.ok(value !== undefined);
  close(value.x, expected.x, tolerance);
  close(value.y, expected.y, tolerance);
  close(value.z, expected.z, tolerance);
}

function assertQuaternion(value: IAutoMovieQuaternion, expected: IAutoMovieQuaternion): void {
  assert.ok(Math.hypot(value.x - expected.x, value.y - expected.y, value.z - expected.z, value.w - expected.w) <= 2e-14);
}

function close(actual: number | undefined, expected: number, tolerance = 1e-12): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) <= tolerance,
    `expected ${actual} within ${tolerance} of ${expected}`);
}

function xyz(x: number, y: number, z = 0): IAutoMovieVector3 {
  return { x, y, z };
}
