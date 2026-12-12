import assert from "node:assert/strict";
import type { AutoMovieVector3Tuple, IAutoMovieSolidSurface } from "@automovie/interface";
import { test } from "vitest";

import { AutoMovieEngineMeshCrossingQuery as Crossing } from "../../geometry/AutoMovieEngineMeshCrossingQuery";
import { AutoMovieEngineSolidVector as Vector } from "../../geometry/AutoMovieEngineSolidVector";
import { collarConstructionPortRings } from "./collarConstructionPortRings";
import { curveConstructionPortCurve } from "./curveConstructionPortCurve";

/**
 * @evidence contracts/development/testing.md#behavioral-verification A parabolic groove bends down along a slit. Its sides remain separated but the columns near each end turn almost halfway around within two samples.
 * @evidence contracts/development/testing.md#independent-expectations Strict intersections of non-neighbouring triangles would put two layers of the collar in the same place. The test reads the finished vertices and does not assume a particular direction for the end column.
 */
test("a bent groove keeps both ends of its collar free of folds", (): void => {
  const count: number = 64;
  const width: number = 24;
  const curve: ReturnType<typeof curveConstructionPortCurve> = curveConstructionPortCurve({
    centre: { station: 0, phase: 0 },
    semi: { stationMetres: 0.00002, phaseRadians: 0.3 },
    sense: 1,
  }, count, undefined);
  assert.ok(curve.success);
  for (const slope of [-0.5, 0.35, 0.5]) {
    const scale: number = width / 0.3;
    const channel: IAutoMovieSolidSurface = {
      name: "groove", orientation: 1,
      jet(u: number, v: number): IAutoMovieSolidSurface.IJet {
        const z: number = scale * v;
        return {
          p: [u * u / 2, u - slope * z * z / (2 * width), z],
          u: [u, 1, 0], v: [0, -scale * slope * z / width, scale],
          uu: [1, 0, 0], uv: [0, 0, 0], vv: [0, -scale * scale * slope / width, 0],
        };
      },
    };
    const result: ReturnType<typeof collarConstructionPortRings> =
      collarConstructionPortRings(channel, curve.value, [0.125, 0.25, 0.5, 1, 2], [-1, 0, 0]);
    assert.ok(result.success);
    const points: AutoMovieVector3Tuple[] = [result.value.rims, ...result.value.points].flat();
    const indices: number[] = [];
    for (let a: number = 0; a < points.length - count; ++a) {
      const b: number = (a + 1) % count === 0 ? a + 1 - count : a + 1;
      const c: number = b + count;
      const d: number = a + count;
      if (Vector.distance(points[a]!, points[c]!) <= Vector.distance(points[b]!, points[d]!))
        indices.push(a, b, c, a, c, d);
      else indices.push(a, b, d, b, c, d);
    }
    const positions: number[] = points.flat().map((mm: number): number => mm / 1000);
    const measure: ReturnType<typeof Crossing.prepareSelf> = Crossing.prepareSelf({
      positions, indices, normals: null, uvs: null, skin: null,
    });
    assert.equal(measure(positions).crossings.length, 0, `groove slope ${slope}`);
  }
});
