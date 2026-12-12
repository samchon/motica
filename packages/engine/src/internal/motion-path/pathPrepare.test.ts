import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { pathPrepare } from "./pathPrepare";

const L = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 5 }, { x: 6, y: 0, z: 5 }];
const near = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, tolerance: number = 1e-12): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < tolerance;

describe("pathPrepare", () => {
  test("refuses too few points, coincident neighbours, a tilt per point missing and an up along the first tangent", () => {
    const few = pathPrepare({ points: [L[0]!] });
    assert.ok(!few.success && few.errors[0]?.cause === "points");
    const closedFew = pathPrepare({ points: [L[0]!, L[1]!], closed: true });
    assert.ok(!closedFew.success && closedFew.errors[0]?.cause === "points");
    const same = pathPrepare({ points: [L[0]!, L[1]!, L[1]!] });
    assert.ok(!same.success && same.errors[0]?.cause === "coincident" && same.errors[0]?.path === "$input.points[2]");
    const tilt = pathPrepare({ points: L, tilt: [0, 0] });
    assert.ok(!tilt.success && tilt.errors[0]?.cause === "tilt");
    const up = pathPrepare({ points: L, join: "straight", up: { x: 0, y: 0, z: 3 } });
    assert.ok(!up.success && up.errors[0]?.cause === "up");
    const combined = pathPrepare({ points: L, tilt: [0], join: "straight", up: { x: 0, y: 0, z: 3 } });
    assert.ok(!combined.success);
    assert.deepEqual(combined.errors.map(({ path }) => path), ["$input.tilt", "$input.up"]);
  });

  test("measures straight joins by arc length and runs on past both ends", () => {
    const result = pathPrepare({ points: L, join: "straight" });
    assert.ok(result.success);
    const path = result.value;
    assert.ok(Math.abs(path.length - 11) < 1e-12);
    assert.equal(path.closed, false);
    assert.ok(near(path.at(2.5).point, { x: 0, y: 0, z: 2.5 }));
    assert.ok(near(path.at(8).point, { x: 3, y: 0, z: 5 }));
    assert.ok(near(path.at(8).tangent, { x: 1, y: 0, z: 0 }));
    assert.ok(near(path.at(12).point, { x: 7, y: 0, z: 5 }));
    assert.ok(near(path.at(-1).point, { x: 0, y: 0, z: -1 }));
  });

  test("faces the first tangent with +Y up and carries the frame around the corner without twist", () => {
    const result = pathPrepare({ points: L, join: "straight" });
    assert.ok(result.success);
    const path = result.value;
    const start = path.at(1).rotation;
    assert.ok(Math.abs(Math.abs(start.w) - 1) < 1e-12);
    const turned = path.at(9).rotation;
    const sign: number = Math.sign(turned.w);
    assert.ok(Math.abs(sign * turned.y - Math.SQRT1_2) < 1e-12 && Math.abs(sign * turned.w - Math.SQRT1_2) < 1e-12);
  });

  test("rolls by the tilt interpolated along each segment", () => {
    const result = pathPrepare({ points: L, join: "straight", tilt: [0, 90, 90] });
    assert.ok(result.success);
    const rotation = result.value.at(2.5).rotation;
    const sign: number = Math.sign(rotation.w);
    assert.ok(Math.abs(sign * rotation.z - Math.sin(Math.PI / 8)) < 1e-12 && Math.abs(sign * rotation.w - Math.cos(Math.PI / 8)) < 1e-12);
  });

  test("wraps a closed path's distance around its length", () => {
    const result = pathPrepare({ points: [L[0]!, { x: 0, y: 0, z: 2 }, { x: 2, y: 0, z: 2 }, { x: 2, y: 0, z: 0 }], join: "straight", closed: true });
    assert.ok(result.success);
    assert.ok(Math.abs(result.value.length - 8) < 1e-12);
    assert.ok(near(result.value.at(9).point, { x: 0, y: 0, z: 1 }));
    assert.ok(near(result.value.at(-1).point, { x: 1, y: 0, z: 0 }));
  });

  test("passes a smooth path through every point", () => {
    const points = [L[0]!, { x: 1, y: 0, z: 3 }, { x: 4, y: 1, z: 4 }, { x: 6, y: 0, z: 8 }];
    const result = pathPrepare({ points });
    assert.ok(result.success);
    for (const point of points) assert.ok(result.value.nearest(point).gap < 1e-9);
  });

  test("finds the nearest place: (3, 0, 9) lies 4 m off the second segment at 8 m", () => {
    const result = pathPrepare({ points: L, join: "straight" });
    assert.ok(result.success);
    const nearest = result.value.nearest({ x: 3, y: 0, z: 9 });
    assert.ok(Math.abs(nearest.distance - 8) < 1e-9);
    assert.ok(Math.abs(nearest.gap - 4) < 1e-9);
  });

  test("bakes arc-length tables once across N=10 vs N=200 repeated, reversed, shuffled and interleaved samples", () => {
    const raw = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 3 },
      { x: 4, y: 1, z: 4 },
      { x: 6, y: 0, z: 8 },
    ];
    let pointReads: number = 0;
    let tiltReads: number = 0;
    const observedPoints = raw.map((pt) => ({
      get x(): number {
        ++pointReads;
        return pt.x;
      },
      get y(): number {
        ++pointReads;
        return pt.y;
      },
      get z(): number {
        ++pointReads;
        return pt.z;
      },
    }));
    const rawTilt: number[] = [0, 15, -10, 20];
    const firstRes = pathPrepare({
      points: observedPoints,
      get tilt(): readonly number[] {
        ++tiltReads;
        return rawTilt;
      },
    });
    const secondRes = pathPrepare({
      points: observedPoints,
      get tilt(): readonly number[] {
        ++tiltReads;
        return rawTilt;
      },
    });
    assert.ok(firstRes.success && secondRes.success);
    const preparedPointReads: number = pointReads;
    const preparedTiltReads: number = tiltReads;
    assert.ok(preparedPointReads > 0);
    assert.equal(preparedTiltReads, 2);

    const first = firstRes.value;
    const second = secondRes.value;
    const refMid = first.at(first.length * 0.5).point;
    for (const samples of [10, 200]) {
      for (let k: number = 0; k < samples; ++k) {
        const d: number = (((k * 31) % samples) / samples) * first.length;
        const a = first.at(d);
        const b = second.at(first.length - d);
        assert.ok(Math.abs(Math.hypot(a.tangent.x, a.tangent.y, a.tangent.z) - 1) < 1e-12);
        assert.ok(Math.abs(Math.hypot(b.tangent.x, b.tangent.y, b.tangent.z) - 1) < 1e-12);
      }
    }
    assert.ok(near(first.at(first.length * 0.5).point, refMid));
    assert.equal(pointReads, preparedPointReads);
    assert.equal(tiltReads, preparedTiltReads);
  });
});
