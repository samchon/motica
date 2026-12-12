import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSweptCapsuleCollision as Sweep, IAutoMovieVector3 } from "@automovie/interface";

import { measureSweptCapsuleCollision } from "./measureSweptCapsuleCollision";

describe("measureSweptCapsuleCollision", (): void => {
  test("verify conservative interval decisions on independently known capsule paths", (): void => {
    /** One world-metre coordinate in the explicit fixture axes. */
    function point(x: number, y: number, z: number = 0): IAutoMovieVector3 {
      return { x, y, z };
    }

    const cord: Sweep.ISpan = {
      a0: point(-0.735, -1),
      b0: point(-0.735, 1),
      a1: point(1.265, -0.8),
      b1: point(1.265, 1.2),
      radius: 0.005,
      basis: "displayed",
    };
    const sphere: Sweep.ISpan = {
      a0: point(0, 0),
      b0: point(0, 0),
      a1: point(0, 0),
      b1: point(0, 0),
      radius: 0.02,
      basis: "displayed",
    };
    const request: Sweep.IProps = {
      first: cord,
      second: sphere,
      startSeconds: 10,
      endSeconds: 10.04,
      maxPenetration: 0,
      maxIntervals: 40,
    };
    const result: Sweep.IResult =
      measureSweptCapsuleCollision(request);
    assert.ok(result.success && result.value.type === "confirmed");
    const witness: Sweep.ISampled = result.value;
    const fraction: number =
      (witness.seconds - request.startSeconds) /
      (request.endSeconds - request.startSeconds);
    const cordX: number = -0.735 + 2 * fraction;
    const actual: number = Math.abs(cordX) - (cord.radius + sphere.radius);
    assert.equal(
      actual < 0 &&
        witness.startSeconds < witness.seconds &&
        witness.endSeconds > witness.seconds,
      true,
      "actual sample lies inside the crossing interval",
    );
    assert.equal(
      nclose(witness.separation, actual, 1e-10),
      true,
      "signed gap at the sample matches the analytic line-to-centre gap",
    );
    assert.equal(
      [-0.735, 0.265, 1.265].every((x: number): boolean => Math.abs(x) > 0.025),
      true,
      "endpoint and midpoint gaps are positive independently of the sampler",
    );
    assert.equal(
      Math.hypot(witness.point.x, witness.point.y, witness.point.z) <
        sphere.radius &&
        Math.hypot(witness.point.x - cordX, witness.point.z) < cord.radius &&
        Math.abs(cordX) / 2 > cord.radius,
      true,
      "the world witness is inside both analytic solids",
    );
    assert.deepEqual(
      measureSweptCapsuleCollision(request),
      result,
      "repeat reads do not depend on predecessor state",
    );

    const offset: IAutoMovieVector3 = point(0, 0, 0.03);
    const miss: Sweep.IResult =
      measureSweptCapsuleCollision({
        ...request,
        second: { ...sphere, a0: offset, b0: offset, a1: offset, b1: offset },
      });
    assert.deepEqual(
      miss,
      { success: true, value: { type: "clear", basis: "displayed", compared: 1 } },
      "parallel miss is separated by one outward-rounded envelope",
    );
    const proxy: Sweep.IResult =
      measureSweptCapsuleCollision({
        ...request,
        first: { ...cord, basis: "proxy" },
      });
    assert.deepEqual(
      proxy.success ? proxy.value.type : null,
      "proxy",
      "a proxy crossing retains proxy evidence",
    );

    const diagonal: Sweep.ISpan = {
      ...cord,
      a0: point(-1, -1),
      b0: point(1, 1),
      a1: point(-1, -1),
      b1: point(1, 1),
    };
    const far: IAutoMovieVector3 = point(0.5, -0.5);
    const limited: Sweep.IResult = measureSweptCapsuleCollision({
      ...request,
      first: diagonal,
      second: { ...sphere, a0: far, b0: far, a1: far, b1: far },
      maxIntervals: 3,
    });
    assert.ok(!limited.success);
    assert.deepEqual(
      limited.value,
      { type: "deferred", reason: "budget", compared: 3 },
      "inseparable axis bounds without a penetration witness defer",
    );
    assert.deepEqual(
      limited.errors.map(({ domain, kind, path, value }) => ({ domain, kind, path, value })),
      [{ domain: "collision", kind: "budget", path: "$input.maxIntervals", value: 3 }],
    );
    const unsupported: Sweep.IResult = measureSweptCapsuleCollision({
      ...request,
      first: null,
      second: null,
    });
    assert.ok(!unsupported.success);
    assert.deepEqual(
      unsupported.value,
      { type: "deferred", reason: "unsupported-motion", compared: 0 },
      "unknown temporal motion cannot count as checked",
    );
    assert.deepEqual(
      unsupported.errors.map(({ kind, path }) => [kind, path]),
      [["unsupported-motion", "$input.first"], ["unsupported-motion", "$input.second"]],
    );
    const noWork: Sweep.IResult = measureSweptCapsuleCollision({
      ...request,
      maxIntervals: 0,
    });
    assert.ok(!noWork.success);
    assert.deepEqual(
      noWork.value,
      { type: "deferred", reason: "budget", compared: 0 },
      "zero work remains deferred",
    );
    const clockLimit: Sweep.IResult = measureSweptCapsuleCollision({
      ...request,
      startSeconds: 1,
      endSeconds: 1 + Number.EPSILON,
    });
    assert.ok(!clockLimit.success);
    assert.deepEqual(clockLimit.value, { type: "deferred", reason: "precision", compared: 1 });
    assert.deepEqual(
      clockLimit.errors.map(({ kind, value }) => ({ kind, value })),
      [{ kind: "precision", value: { startSeconds: 1, endSeconds: 1 + Number.EPSILON } }],
    );
    assert.deepEqual(
      measureSweptCapsuleCollision({
        ...request,
        maxPenetration: 0.03,
      }),
      { success: true, value: { type: "clear", basis: "displayed", compared: 0 } },
      "an allowance exceeding both radii proves no violation",
    );
    assert.throws(
      (): Sweep.IResult =>
        measureSweptCapsuleCollision({
          ...request,
          endSeconds: 10,
        }),
      /clock/,
    );
  });
});
