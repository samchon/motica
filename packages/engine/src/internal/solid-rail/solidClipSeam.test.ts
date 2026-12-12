import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import type { IAutoMovieSolidBody, IAutoMovieSolidCycle, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidBodyCreate } from "../solid-body/solidBodyCreate";
import { solidClipSeam } from "./solidClipSeam";

// A flat chart read directly in millimetres, with either face orientation.
function sheet(name: string, orientation: 1 | -1): IAutoMovieSolidSurface {
  return {
    name,
    orientation,
    domain: [6, 12],
    jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({
      success: true,
      value: {
        p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
      },
    }),
  };
}

// Opposite faces whose optional shared rectangle has a seam at u = 8.
function flatBody(shared: boolean): IAutoMovieSolidBody.IBody {
  const result: IAutoMovieSolidBody.IBody = solidBodyCreate(
    "flat seam",
    [sheet("front", 1), sheet("back", -1)].map((surface: IAutoMovieSolidSurface): IAutoMovieSolidBody.IFaceInput => ({ surface, stations: [6, 12], phases: [-1, 1] })),
  );
  if (shared) {
    result.mesh.positions.push(8, -1, 0, 8, 1, 0, 10, 1, 0, 10, -1, 0);
    result.faces.forEach((face: IAutoMovieSolidBody.IFace, index: number): void => {
      const chart: [number, number][] = [[8, -1], [8, 1], [10, 1], [10, -1]];
      face.cycles.push({
        kind: "island",
        vertices: [0, 1, 2, 3],
        chart,
        neighbours: chart.map((from: [number, number], k: number): IAutoMovieSolidCycle.INeighbour => ({ face: 1 - index, from, to: chart[(k + 1) % chart.length]! })),
      });
    });
  }
  return result;
}

type Sample = Parameters<typeof solidClipSeam>[3];

function sample(u: number, v: number): Sample {
  return { hostFace: 0, host: [u, v], hostPoint: [u, v, 0] } as Sample;
}

describe("solidClipSeam", (): void => {
  test("ends on the shared seam of a flat chart stand off nothing", (): void => {
    const measured: ReturnType<typeof solidClipSeam> =
      solidClipSeam(flatBody(true), 0, 1, sample(8, -0.5), sample(8, 0.5));
    assert.deepEqual(requireGeometryValue(measured), { ends: 0, seam: 0 });
  });

  test("ends beside the seam stand off by their distance from its chord", (): void => {
    const { ends, seam } = requireGeometryValue(
      solidClipSeam(flatBody(true), 0, 1, sample(7, -0.5), sample(8.5, 0.5)),
    );
    assert.equal(ends, 1);
    assert.equal(seam, 0);
  });

  test("faces sharing no segment, or a missing face, have an infinite standoff", (): void => {
    assert.deepEqual(
      requireGeometryValue(solidClipSeam(flatBody(false), 0, 1, sample(8, -0.5), sample(8, 0.5))),
      { ends: Infinity, seam: 0 },
    );
    assert.deepEqual(
      requireGeometryValue(solidClipSeam(flatBody(true), 0, 5, sample(8, -0.5), sample(8, 0.5))),
      { ends: Infinity, seam: 0 },
    );
  });
});
