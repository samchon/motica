import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidAtlas, IAutoMovieSolidBody, IAutoMovieSolidCycle, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidBodyMergeKept } from "./solidBodyMergeKept";

const PLANE: IAutoMovieSolidSurface = {
  name: "plane",
  orientation: 1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: {
    p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0],
  } }),
};

function cycle(kept: (u: number, v: number) => boolean): IAutoMovieSolidCycle.ICycle {
  // The exact reader covers the whole chart, so it decides the side.
  const chart: IAutoMovieSolidCycle.ICycle["chart"] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  return { kind: "hole", vertices: [0, 1, 2, 3], chart, neighbours: [], exact: {
    count: chart.length,
    kept: (u, v) => ({ success: true, value: kept(u, v) }),
    across: (u, v) => ({ success: true, value: { u, v } }),
  } };
}

function face(cycles: IAutoMovieSolidCycle.ICycle[], atlasKept?: IAutoMovieSolidAtlas["kept"]): IAutoMovieSolidBody.IFace {
  return {
    surface: PLANE,
    stations: [0, 1],
    phases: [0, 1],
    cycles,
    sourceAtlas:
      atlasKept === undefined
        ? undefined
        : { atlas: { kept: atlasKept } as unknown as IAutoMovieSolidAtlas, face: 3, offset: 0 },
  };
}

describe("solidBodyMergeKept", (): void => {
  test("a face without cycles or atlas keeps every point", (): void => {
    assert.equal(solidBodyMergeKept(face([]), 0.5, 0.5).value, true);
  });

  test("every cycle must hold the point", (): void => {
    const left = cycle((u: number): boolean => u < 0.5);
    const low = cycle((_: number, v: number): boolean => v < 0.5);
    assert.equal(solidBodyMergeKept(face([left, low]), 0.25, 0.25).value, true);
    assert.equal(solidBodyMergeKept(face([left, low]), 0.25, 0.75).value, false);
    assert.equal(solidBodyMergeKept(face([left, low]), 0.75, 0.25).value, false);
  });

  test("the source atlas is asked for its own face first", (): void => {
    const asked: number[] = [];
    const atlas: IAutoMovieSolidAtlas["kept"] = (f: number, u: number) => {
      asked.push(f);
      return { success: true, value: u > 0.1 };
    };
    assert.equal(solidBodyMergeKept(face([cycle((): boolean => true)], atlas), 0.05, 0.5).value, false);
    assert.equal(solidBodyMergeKept(face([cycle((): boolean => true)], atlas), 0.5, 0.5).value, true);
    assert.deepEqual(asked, [3, 3]);
  });
});
