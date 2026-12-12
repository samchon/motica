import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { ISplitRailVertices } from "./prepareSplitRailVertices";
import type {
  IAutoMovieConstructionState,
  IAutoMovieLoftChain,
  IAutoMovieSolidBody,
  IAutoMovieSolidSurface,
} from "@automovie/interface";


import type { IConstructionSplitRealizeChildRailPublication } from "./IConstructionSplitRealizeChildRailPublication";
import { publishChildRail } from "./publishChildRail";

describe("publishChildRail", () => {
  const turn: number = 2 * Math.PI;
  const face = { name: "child", orientation: 1 } as IAutoMovieSolidSurface;
  const chain = { name: "band" } as IAutoMovieLoftChain;
  const setup = (phases: number[]) => {
    const body = { faces: [{ surface: face, cycles: [] }] } as unknown as IAutoMovieSolidBody.IBody;
    const state = { faces: new Map(), chains: new Map(), chainList: [], chainSurfaces: [] } as unknown as IAutoMovieConstructionState.IState;
    const child: IConstructionSplitRealizeChildRailPublication = {
      index: 0,
      kind: "start",
      rail: { station: 10, at: (psi: number) => ({ success: true, value: 10 + psi }) },
      band: { childPhases: phases, length: 40, chain },
      face,
      edge: undefined,
    };
    return { body, state, child };
  };
  const clock = (k: number): number => (turn * k) / 3;
  const forward: ISplitRailVertices = {
    indices: [7, 8, 9],
    chart: [[10, 0], [11, 1], [12, 2]],
    closing: [10 + turn, turn],
  };
  const backward: ISplitRailVertices = {
    indices: [7, 8, 9],
    chart: [[12, 2], [11, 1], [10, 0]],
    closing: [12 - turn, 2 - turn],
  };

  test("publishes the rail cycle in increasing child phase with neighbours on the band's end", () => {
    const { body, state, child } = setup([0, 1, 2]);
    publishChildRail(body, state, "split.band", 4, child, forward, 3, clock, turn);
    const cycle = body.faces[0]!.cycles[0]!;
    assert.equal(cycle.kind, "start");
    assert.deepEqual(cycle.vertices, [7, 8, 9]);
    assert.deepEqual(cycle.chart, [
      [10, 0],
      [11, 1],
      [12, 2],
    ]);
    assert.deepEqual(
      cycle.neighbours.map((n) => [n.face, n.from, n.to]),
      [
        [4, [40, clock(0)], [40, clock(1)]],
        [4, [40, clock(1)], [40, clock(2)]],
        [4, [40, clock(2)], [40, clock(0) + turn]],
      ],
    );
    assert.equal("along" in cycle, false);
  });

  test("reverses falling phases and wraps back one turn", () => {
    const { body, state, child } = setup([2, 1, 0]);
    publishChildRail(body, state, "split.band", 4, child, backward, 3, clock, turn);
    const cycle = body.faces[0]!.cycles[0]!;
    assert.deepEqual(cycle.vertices, [9, 8, 7]);
    assert.deepEqual(cycle.neighbours[2]!.to, [40, clock(2) - turn]);
  });

  test("registers the band's face, chain and surface", () => {
    const { body, state, child } = setup([0, 1, 2]);
    publishChildRail(body, state, "split.band", 4, child, forward, 3, clock, turn);
    assert.equal(state.faces.get("split.band"), 4);
    assert.equal(state.chains.get("split.band"), chain);
    assert.deepEqual(state.chainList, [chain]);
    assert.deepEqual(state.chainSurfaces, [face]);
  });

  test("reads the rail's stations along a cut", () => {
    const { body, state, child } = setup([0, 1, 2]);
    const cut = {} as NonNullable<IConstructionSplitRealizeChildRailPublication["rail"]["cut"]>;
    publishChildRail(body, state, "split.band", 4, { ...child, rail: { ...child.rail, cut } }, forward, 3, clock, turn);
    assert.equal(body.faces[0]!.cycles[0]!.along, child.rail.at);
  });
});
