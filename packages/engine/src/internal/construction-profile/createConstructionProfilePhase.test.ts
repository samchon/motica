import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionFrame,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { createConstructionProfilePhase } from "./createConstructionProfilePhase";

describe("createConstructionProfilePhase", () => {
  // One loop over stations [0, 10] mm with a reversed piece on clocks [1, 3]: coordinate c reads clock 3 - 2c.
  const definition = {
    loops: [
      {
        id: "outer",
        kind: "outer",
        orientation: 1,
        domain: { start: 0, end: 0.01 },
        pieces: [{ id: "a", source: "curve", clock: { start: 1, end: 3 }, direction: -1, branch: "b" }],
      },
    ],
  } as IAutoMovieConstructionProfile;
  // The local curve (clock, station) with unit phase speed and a unit second phase derivative along v.
  const curve = (phase: boolean, empty: boolean = false): IAutoMovieConstructionProfileSource.ICurve => {
    const read = (station: number, clock: number): IAutoMovieResult<IAutoMovieConstructionProfileSource.IJet, IAutoMovieGeometryError, null> =>
      empty
        ? refuseGeometry("surface", "Original profile phase derivatives are unavailable.", { path: "curve.phase", value: clock })
        : { success: true, value: {
          p: { u: clock, v: station }, s: { u: 0, v: 1 }, t: { u: 1, v: 0 },
          ss: { u: 0, v: 0 }, st: { u: 0, v: 0 }, tt: { u: 0, v: 1 },
        } };
    return {
      domain: { start: 0, end: 10 },
      clock: { start: 1, end: 3 },
      point: (station: number, clock: number) => ({ success: true, value: { u: clock, v: station } }),
      jet: read,
      ...(phase ? { phase: read } : {}),
    };
  };
  const source = (c: IAutoMovieConstructionProfileSource.ICurve, spread: number = 1): IAutoMovieConstructionProfileSource =>
    ({
      curves: new Map([["curve", c]]),
      plane: { id: "p", axis: { at: (): IAutoMovieLoftSectionFrame => ({ origin: [10, 0, 0], u: [0, spread, 0], v: [0, 0, 1] }) } },
    }) as unknown as IAutoMovieConstructionProfileSource;

  test("places the local reading in the world and scales its derivatives by the clock's span and direction", () => {
    for (const phase of [true, false])
      assert.deepEqual(createConstructionProfilePhase(source(curve(phase)), definition)("a", 5, 0.25).value, {
        p: { x: 10, y: 2.5, z: 5 },
        // The frame carries each component as scale * (u x + v y); -2 * (0 + 0) is -0.
        t: { x: -0, y: -2, z: -0 },
        tt: { x: 0, y: 0, z: 4 },
      });
  });

  test("refuses a query outside the piece's chart", () => {
    const read = createConstructionProfilePhase(source(curve(true)), definition);
    for (const query of [
      { piece: "b", station: 5, coordinate: 0.5 },
      { piece: "a", station: -1, coordinate: 0.5 },
      { piece: "a", station: 11, coordinate: 0.5 },
      { piece: "a", station: 5, coordinate: -0.1 },
      { piece: "a", station: 5, coordinate: 1.1 },
    ]) {
      const result = read(query.piece, query.station, query.coordinate);
      assert.ok(!result.success);
      assert.match(result.errors[0]!.reason, /Original phase query is outside its actual piece chart/);
    }
  });

  test("refuses a curve that cannot differentiate there", () => {
    const result = createConstructionProfilePhase(source(curve(true, true)), definition)("a", 5, 0.5);
    assert.ok(!result.success);
    assert.deepEqual(result, refuseGeometry("surface", "Original profile phase derivatives are unavailable.", {
      path: "curve.phase",
      value: 2,
    }));
  });

  test("refuses a world placement that overflows", () => {
    // Clock 2 along u = (0, MAX_VALUE, 0) reads 2 MAX_VALUE.
    const result = createConstructionProfilePhase(source(curve(true), Number.MAX_VALUE), definition)("a", 5, 0.5);
    assert.ok(!result.success);
    assert.match(result.errors[0]!.reason, /Original phase query has an unrepresentable world result/);
  });
});
