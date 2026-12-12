import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMesh, IAutoMovieVector3 } from "@automovie/interface";

import { meshSweep } from "./meshSweep";

/** A 2 m square section in metres. */
const square = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];

function sweep(
  section: readonly { x: number; y: number }[],
  points: IAutoMovieVector3[],
  normal: IAutoMovieVector3,
): ReturnType<typeof meshSweep> {
  return meshSweep({
    sweep: {
      spine: { points, normal },
      stations: [{ at: 0, section: { type: "polygon", points: [...section] } }],
      correspondence: "parameter",
    },
    shading: "smooth",
  });
}

/** Enclosed volume by the divergence theorem: the sum of each triangle's origin tetrahedron. */
function volume(mesh: IAutoMovieMesh): number {
  const p: number[] = mesh.positions;
  const indices: number[] = mesh.indices!;
  let sum: number = 0;
  for (let k: number = 0; k < indices.length; k += 3) {
    const [a, b, c] = [indices[k]!, indices[k + 1]!, indices[k + 2]!].map(
      (i: number): number => 3 * i,
    ) as [number, number, number];
    sum +=
      p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) -
      p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) +
      p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
  }
  return sum / 6;
}

describe("meshSweep", () => {
  test("encloses the section times the spine length and rebuilds a bent sweep identically", () => {
    const vertical = sweep(
      square,
      [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 2, z: 0 },
      ],
      { x: 1, y: 0, z: 0 },
    );
    // A 4 m^2 square swept 2 m.
    assert.ok(vertical.success);
    assert.ok(Math.abs(volume(vertical.value) - 8) <= 1e-12);
    const small = square.map(({ x, y }) => ({ x: x * 0.1, y: y * 0.1 }));
    const bend: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
      { x: 2, y: 2, z: 0 },
    ];
    const bent = sweep(small, bend, { x: 0, y: 0, z: 1 });
    assert.ok(bent.success && bent.value.indices!.length > 0);
    assert.deepEqual(sweep(small, bend, { x: 0, y: 0, z: 1 }), bent);
  });

  test("emits one metric UV pair per vertex whose v runs the spine length", () => {
    const unit = square.map(({ x, y }) => ({ x: x / 2, y: y / 2 }));
    const result = sweep(
      unit,
      [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 3 },
      ],
      { x: 1, y: 0, z: 0 },
    );
    assert.ok(result.success);
    const loft = result.value;
    assert.equal(loft.uvs!.length, (loft.positions.length / 3) * 2);
    // v is metres along a 3 m spine, not a normalized 1.
    const v: number[] = loft.uvs!.filter((_: number, i: number): boolean => i % 2 === 1);
    assert.ok(Math.abs(Math.max(...v) - 3) <= 1e-9);
  });

  test("refuses a spine of one point and one of coincident points", () => {
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const up: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    refuses(sweep(square, [origin], up), /sweep spine needs at least two points/);
    refuses(
      sweep(square, [origin, { ...origin }], up),
      /sweep spine points 0 and 1 coincide/,
    );
  });

  test("refuses rows that do not run from 0 to 1 and fewer than three columns", () => {
    const spine: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
    ];
    const base = {
      sweep: {
        spine: { points: spine, normal: { x: 1, y: 0, z: 0 } },
        stations: [{ at: 0, section: { type: "polygon" as const, points: square } }],
        correspondence: "parameter" as const,
      },
    };
    refuses(
      meshSweep({ ...base, rows: [0, 0.5] }),
      /sweep mesh rows must run from 0 to 1 with at least two rings/,
    );
    refuses(
      meshSweep({ ...base, rows: [0, 0.5, 0.5, 1] }),
      /sweep mesh row 2 must follow row 1/,
    );
    refuses(
      meshSweep({ ...base, columns: 2 }),
      /sweep mesh columns must be an integer of at least 3/,
    );
  });
});

function refuses(result: ReturnType<typeof meshSweep>, reason: RegExp): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.match(result.errors[0]!.reason, reason);
}
