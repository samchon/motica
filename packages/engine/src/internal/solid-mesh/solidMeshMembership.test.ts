import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidCycle, IAutoMovieSolidMesh, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidMeshMembership } from "./solidMeshMembership";

const PLANE: IAutoMovieSolidSurface = {
  name: "plane",
  orientation: 1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
    p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
  } }),
};

const FACE: IAutoMovieSolidMesh.IFace = {
  surface: PLANE,
  stations: [0, 1.5, 3],
  phases: [0, 4],
  loops: [{ kind: "hole", vertices: [0, 1, 2, 3], chart: [[1, 1], [2, 1], [2, 2], [1, 2]] }],
};

describe("solidMeshMembership", (): void => {
  test("explains the query, its source reading and the face domain", (): void => {
    const asked: IAutoMovieSolidCycle.IChartPoint[] = [];
    const explained: IAutoMovieSolidMesh.IMembership = solidMeshMembership(FACE, (u: number, v: number): boolean => {
      asked.push({ u, v });
      return u > v;
    }, 2.5, 0.5);
    assert.deepEqual(asked, [{ u: 2.5, v: 0.5 }]);
    assert.deepEqual(explained.query, { u: 2.5, v: 0.5 });
    assert.equal(explained.source, true);
    assert.equal(explained.residual, false);
    assert.deepEqual(explained.stationDomain, { start: 0, end: 3 });
    assert.deepEqual(explained.phaseDomain, { start: 0, end: 4 });
    assert.equal(explained.period, undefined);
    assert.equal(explained.loops.length, 1);
    assert.deepEqual(explained.loops[0]!.centre, { u: 1.5, v: 1.5 });
    assert.equal(explained.loops[0]!.kind, "hole");
  });

  test("a loop that refuses the point names its foot segment", (): void => {
    const inside: IAutoMovieSolidMesh.IMembershipLoop = solidMeshMembership(FACE, (): boolean => false, 1.5, 1.2).loops[0]!;
    const outside: IAutoMovieSolidMesh.IMembershipLoop = solidMeshMembership(FACE, (): boolean => false, 2.5, 2.5).loops[0]!;
    assert.notEqual(inside.kept, outside.kept);
    for (const loop of [inside, outside])
      if (loop.kept) {
        assert.equal(loop.foot, null);
        assert.deepEqual(loop.edge, []);
      } else {
        assert.ok(loop.foot !== null);
        const chart = FACE.loops[0]!.chart;
        const from = chart[loop.foot.segment]!;
        const to = chart[(loop.foot.segment + 1) % chart.length]!;
        assert.deepEqual(loop.edge, [{ u: from[0], v: from[1] }, { u: to[0], v: to[1] }]);
      }
    // The refused point (1.5, 1.2) inside the hole is nearest the bottom edge.
    const refused: IAutoMovieSolidMesh.IMembershipLoop = inside.kept ? outside : inside;
    if (refused === inside) assert.deepEqual(refused.edge, [{ u: 1, v: 1 }, { u: 2, v: 1 }]);
  });
});
