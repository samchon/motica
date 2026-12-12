import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { IAutoMovieLoftChain } from "@automovie/interface";

import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import { requireGeometryValue } from "../test/engine/geometry/requireGeometryValue";
import { continueSeamStations } from "./continueSeamStations";

describe("continueSeamStations", () => {
  // Stations 0, 1, 3, 4 (intervals 1, 2, 1). The natural spline through
  // 0, 2, 1, 3 solves 6 M1 + 2 M2 = -15 and 2 M1 + 6 M2 = 15, so its
  // curvatures are 0, -3.75, 3.75, 0 and its interval-start slopes
  // (y1 - y0) / h - h (2 M0 + M1) / 6 are 2.625, 0.75, 0.75, with the last
  // interval's end slope 2.625. The constant column has none.
  const stations: number[] = [0, 1, 3, 4];
  const values: number[][] = [
    [0, 1],
    [2, 1],
    [1, 1],
    [3, 1],
  ];
  const slopes: number[][] = [
    [2.625, 0],
    [0.75, 0],
    [0.75, 0],
    [2.625, 0],
  ];
  const curvatures: number[][] = [
    [0, 0],
    [-3.75, 0],
    [3.75, 0],
    [0, 0],
  ];
  function near(a: readonly number[], b: readonly number[]): boolean {
    return a.length === b.length && a.every((x, i) => Math.abs(x - b[i]!) <= 1e-12);
  }
  function layer(k: number): IAutoMovieLoftChain.ILayer {
    return { y: stations[k]!, coefficients: values[k]!, slopes: [0, 0] };
  }
  const chain: IAutoMovieLoftChain = {
    name: "seam",
    basis: "spline",
    order: 1,
    rule: "polar",
    samples: 1,
    layers: stations.map((_, k) => layer(k)),
  };

  it("gives every layer the natural spline's slopes and curvatures", () => {
    const solved: IAutoMovieLoftChain = requireGeometryValue(continueSeamStations(chain, []));
    solved.layers.forEach((l, k) => {
      assert.ok(near(l.slopes, slopes[k]!), `slopes ${k}`);
      assert.ok(near(l.curvatures!, curvatures[k]!), `curvatures ${k}`);
      assert.deepEqual(l.coefficients, values[k]);
    });
    assert.equal(chain.layers[0]!.curvatures, undefined);
  });

  it("keeps a listed layer's own jets while its values still shape the spline", () => {
    const own: IAutoMovieLoftChain.ILayer = {
      ...layer(1),
      slopes: [9, 9],
      curvatures: [7, 7],
    };
    const solved: IAutoMovieLoftChain = requireGeometryValue(continueSeamStations(
      { ...chain, layers: [chain.layers[0]!, own, chain.layers[2]!, chain.layers[3]!] },
      [1],
    ));
    assert.equal(solved.layers[1], own);
    assert.ok(near(solved.layers[2]!.curvatures!, curvatures[2]!));
  });

  it("refuses a kept layer without curvatures", () => {
    assert.match(
      readMissingGeometryRefusal(continueSeamStations(chain, [1])),
      /Kept layer 1 of seam carries no curvatures/,
    );
  });

  it("splines a lift absent on most layers as zero there", () => {
    // Lifts 0, 2, 0, 0 solve 6 M1 + 2 M2 = -18 and 2 M1 + 6 M2 = 6, so
    // M = 0, -3.75, 2.25, 0 and the slopes are 2.625, 0.75, -0.75, 0.375.
    const solved: IAutoMovieLoftChain = requireGeometryValue(continueSeamStations(
      {
        ...chain,
        layers: chain.layers.map((l, k) => (k === 1 ? { ...l, lift: [2] } : l)),
      },
      [],
    ));
    assert.deepEqual(
      solved.layers.map((l) => l.lift),
      [[0], [2], [0], [0]],
    );
    assert.ok(
      near(
        solved.layers.map((l) => l.liftSlopes![0]!),
        [2.625, 0.75, -0.75, 0.375],
      ),
    );
  });

  it("splines stated planes, whose rising origin has unit slope and no curvature", () => {
    const solved: IAutoMovieLoftChain = requireGeometryValue(continueSeamStations(
      {
        ...chain,
        layers: chain.layers.map((l) => ({
          ...l,
          frame: { origin: [0, l.y, 0], u: [1, 0, 0], v: [0, 0, 1] },
        })),
      },
      [],
    ));
    for (const l of solved.layers) {
      assert.ok(near([...l.frameSlopes!.origin, ...l.frameSlopes!.u, ...l.frameSlopes!.v], [0, 1, 0, 0, 0, 0, 0, 0, 0]));
      assert.ok(
        near(
          [...l.frameCurvatures!.origin, ...l.frameCurvatures!.u, ...l.frameCurvatures!.v],
          [0, 0, 0, 0, 0, 0, 0, 0, 0],
        ),
      );
    }
  });
});
