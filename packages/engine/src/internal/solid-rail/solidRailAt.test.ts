import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieSolidAtlas, IAutoMovieSolidIntersection, IAutoMovieSolidRail, IAutoMovieSolidSurface } from "@automovie/interface";

import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { solidRailAt } from "./solidRailAt";

const CHORD: number = 2;
const zero: AutoMovieVector3Tuple = [0, 0, 0];
/* A plane through the origin charted by two world vectors. */
function plane(name: string, along: AutoMovieVector3Tuple, across: AutoMovieVector3Tuple): IAutoMovieSolidSurface {
  return {
    name,
    orientation: 1,
    domain: [-100, 100],
    jet: (s: number, t: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [s * along[0] + t * across[0], s * along[1] + t * across[1], s * along[2] + t * across[2]],
        u: along,
        v: across,
        uu: zero,
        uv: zero,
        vv: zero,
      },
    }),
  };
}
/* The host: the plane z = 0, charted by x and y, with no boundary. */
const host: IAutoMovieSolidAtlas = {
  name: "host",
  faces: [plane("host", [1, 0, 0], [0, 1, 0])],
  kept: () => ({ success: true, value: true }),
  across: () => ({ success: true, value: null }),
};
/* The curve point at the origin, running along +x, with the given chart rates. */
const at = (rate: [number, number, number, number]): IAutoMovieSolidIntersection.IPoint => ({
  t: 0,
  s: 0,
  phi: 0,
  y: 0,
  theta: 0,
  face: 0,
  point: zero,
  tangent: [1, 0, 0],
  second: zero,
  rate,
  rate2: [0, 0, 0, 0],
  angle: Math.PI / 2,
});

/* The rail's part offset angle from +z toward +x, in degrees, for a part plane tilted by `degrees` about y. */
function lean(degrees: number, mode: IAutoMovieSolidRail.Mode, share?: number): number {
  const a: number = (degrees * Math.PI) / 180;
  const rail = requireGeometryValue(solidRailAt(
    plane("part", [Math.sin(a), 0, Math.cos(a)], [Math.cos(a), 0, -Math.sin(a)]),
    host,
    at([Math.sin(a), Math.cos(a), 1, 0]),
    "outside",
    CHORD,
    CHORD,
    mode,
    undefined,
    share,
  ));
  assert(rail !== null, `no ${mode} rail at ${degrees}`);
  const [x, y, z]: Readonly<AutoMovieVector3Tuple> = rail.partPoint;
  assert(Math.abs(Math.hypot(x, y, z) - CHORD) < 1e-9 && z > 0, `${mode} chord at ${degrees}`);
  return (Math.atan2(x, z) * 180) / Math.PI;
}

describe("solidRailAt", () => {
  test("places the part offset square, along the station line, or leaned between them", () => {
    for (const degrees of [0, 90]) assert(Math.abs(lean(degrees, "lean")) < 1e-9, `square at ${degrees}`);
    for (let degrees: number = 10; degrees <= 80; degrees += 10) {
      const leant: number = lean(degrees, "lean");
      assert(leant > 1 && leant < degrees, `between at ${degrees}`);
      assert(Math.abs(lean(-degrees, "lean") + leant) < 1e-9, `odd at ${degrees}`);
      assert(Math.abs(lean(degrees, "square")) < 1e-9, `square rail at ${degrees}`);
      assert(Math.abs(lean(degrees, "station") - degrees) < 1e-9, `station rail at ${degrees}`);
      assert(Math.abs(lean(degrees, "lean", 0)) < 1e-9, `no share at ${degrees}`);
      const half: number = lean(degrees, "lean", 0.5);
      assert(half > 0.5 && half < leant, `half a share at ${degrees}`);
    }
  });
});
