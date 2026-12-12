import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidIntersection, IAutoMovieSolidJoin, IAutoMovieSolidRail, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidJoinRibbons } from "./solidJoinRibbons";

/* Host: the plane z = 0 charted by (x / 2, y), facing down. Part: the plane x = 0 charted by (z / 3, y). */
const host: IAutoMovieSolidSurface = {
  name: "host",
  orientation: -1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [2 * u, v, 0], u: [2, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
};
const part: IAutoMovieSolidSurface = {
  name: "part",
  orientation: 1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [0, v, 3 * u], u: [0, 0, 3], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
};
const curve: IAutoMovieSolidIntersection.IPoint = {
  t: 0, s: 0, phi: 0, face: 0, y: 0, theta: 0,
  point: [0, 0, 0], tangent: [0, 1, 0], second: [0, 0, 0],
  rate: [0, 1, 0, 1], rate2: [0, 0, 0, 0], angle: Math.PI / 2,
};

describe("solidJoinRibbons", () => {
  test("scales both ribbons to the rail chord and orients the host normal", () => {
    // The rail runs from the host point (2, 0, 0) to the part point (0, 0, 3): chord sqrt 13.
    const rail: IAutoMovieSolidRail.IRail = {
      curve,
      s: 1,
      phi: 0,
      sigma: 1,
      partAcross: [1, 0],
      partPoint: [0, 0, 3],
      hostFace: 0,
      host: [1, 0],
      across: [-1, 0],
      hostPoint: [2, 0, 0],
    };
    const chord: number = Math.sqrt(13);
    const column: IAutoMovieSolidJoin.IColumn = requireGeometryValue(solidJoinRibbons(part, host, rail));
    assert.equal(column.rail, rail);
    // Host ribbon leaves against `across` at world speed 2, scaled by chord / 2: first = chord (1, 0, 0).
    assert.deepEqual(column.start.point, [2, 0, 0]);
    assert(Math.abs(column.start.first[0] - chord) < 1e-15 && column.start.first[1] === 0 && column.start.first[2] === 0);
    // Part ribbon leaves along `partAcross` at world speed 3, scaled by chord / 3: first = chord (0, 0, 1).
    assert.deepEqual(column.end.point, [0, 0, 3]);
    assert(Math.abs(column.end.first[2] - chord) < 1e-15 && column.end.first[0] === 0 && column.end.first[1] === 0);
    assert.deepEqual(column.end.second, [0, 0, 0]);
    // u x v = (0, 0, 2), flipped by the host's orientation.
    assert.deepEqual(column.outward.map((x: number): number => x + 0), [0, 0, -2]);
  });
});
