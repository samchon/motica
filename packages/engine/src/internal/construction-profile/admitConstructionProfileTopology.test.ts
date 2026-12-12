import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileSource,
} from "@automovie/interface";


import { admitConstructionProfileTopology } from "./admitConstructionProfileTopology";

describe("admitConstructionProfileTopology", () => {
  const curve = (period: number | undefined): IAutoMovieConstructionProfileSource.ICurve => ({
    domain: { start: 0, end: 1 },
    clock: { start: 0, end: 1 },
    ...(period === undefined ? {} : { period }),
    point: () => ({ success: true, value: { u: 0, v: 0 } }),
    jet: () => ({ success: true, value: {
      p: { u: 0, v: 0 }, s: { u: 0, v: 0 }, t: { u: 0, v: 0 },
      ss: { u: 0, v: 0 }, st: { u: 0, v: 0 }, tt: { u: 0, v: 0 },
    } }),
  });
  const definition = {
    loops: [
      {
        id: "outer",
        kind: "outer",
        orientation: 1,
        domain: { start: 0, end: 1 },
        pieces: [
          { id: "a", source: "first", clock: { start: 0, end: 1 }, direction: 1, branch: "b" },
          { id: "b", source: "second", clock: { start: 0, end: 1 }, direction: 1, branch: "b" },
        ],
      },
    ],
  } as IAutoMovieConstructionProfile;
  const source = (first: number | undefined, second: number | undefined): IAutoMovieConstructionProfileSource =>
    ({ curves: new Map([["first", curve(first)], ["second", curve(second)]]) }) as unknown as IAutoMovieConstructionProfileSource;

  test("admits positive and omitted periods", () => {
    assert.ok(admitConstructionProfileTopology(definition, source(1, undefined)).success);
    assert.ok(admitConstructionProfileTopology(definition, source(undefined, 2 * Math.PI)).success);
  });

  test("admits a piece whose source the source does not declare", () => {
    assert.ok(admitConstructionProfileTopology(definition, { curves: new Map() } as unknown as IAutoMovieConstructionProfileSource).success);
  });

  test("refuses the first piece whose declared period is not positive", () => {
    const second = admitConstructionProfileTopology(definition, source(1, 0));
    const first = admitConstructionProfileTopology(definition, source(-1, 0));
    assert.ok(!first.success && !second.success);
    assert.match(second.errors[0]!.reason, /Original piece b has no positive declared period/);
    assert.match(first.errors[0]!.reason, /Original piece a has no positive declared period/);
  });
});
