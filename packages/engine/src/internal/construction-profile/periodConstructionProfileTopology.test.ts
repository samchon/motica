import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionProfileLoop,
  IAutoMovieConstructionProfilePiece,
  IAutoMovieConstructionProfileSource,
} from "@automovie/interface";


import { periodConstructionProfileTopology } from "./periodConstructionProfileTopology";

describe("periodConstructionProfileTopology", () => {
  const piece = (clock: IAutoMovieConstructionProfilePiece["clock"]): IAutoMovieConstructionProfilePiece => ({ id: "a", source: "s", clock, direction: 1, branch: "b" });
  const loop = (pieces: IAutoMovieConstructionProfilePiece[]): IAutoMovieConstructionProfileLoop => ({
    id: "l",
    kind: "outer",
    orientation: 1,
    domain: { start: 0, end: 1 },
    pieces,
  });
  const curve = (period: number | undefined): IAutoMovieConstructionProfileSource.ICurve => ({
    domain: { start: 0, end: 1 },
    clock: { start: 0, end: 4 },
    ...(period === undefined ? {} : { period }),
    point: () => ({ success: true, value: { u: 0, v: 0 } }),
    jet: () => ({ success: true, value: {
      p: { u: 0, v: 0 }, s: { u: 0, v: 0 }, t: { u: 0, v: 0 },
      ss: { u: 0, v: 0 }, st: { u: 0, v: 0 }, tt: { u: 0, v: 0 },
    } }),
  });

  test("closes a lone piece that spans exactly one period", () => {
    const only: IAutoMovieConstructionProfilePiece = piece({ start: 0.5, end: 2.5 });
    assert.equal(periodConstructionProfileTopology(loop([only]), only, curve(2)), 1);
  });

  test("leaves open a partial span, an aperiodic curve and a loop of several pieces", () => {
    const only: IAutoMovieConstructionProfilePiece = piece({ start: 0.5, end: 2 });
    assert.equal(periodConstructionProfileTopology(loop([only]), only, curve(2)), undefined);
    const full: IAutoMovieConstructionProfilePiece = piece({ start: 0, end: 2 });
    assert.equal(periodConstructionProfileTopology(loop([full]), full, curve(undefined)), undefined);
    assert.equal(periodConstructionProfileTopology(loop([full, piece({ start: 2, end: 4 })]), full, curve(2)), undefined);
  });
});
