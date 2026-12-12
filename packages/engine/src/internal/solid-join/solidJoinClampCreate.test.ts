import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSolidIntersection, IAutoMovieSolidJoin, IAutoMovieSolidJoinWidthLaw, IAutoMovieSolidSurface } from "@automovie/interface";

import { SOLID_JOIN_CLAMP_LEAST } from "./SOLID_JOIN_CLAMP_LEAST";
import { SOLID_JOIN_CLAMP_SHRINK } from "./SOLID_JOIN_CLAMP_SHRINK";
import { solidJoinClampCreate } from "./solidJoinClampCreate";

const n: number = 32;
const start: number = 0.25;
const plane: IAutoMovieSolidSurface = {
  name: "plane",
  orientation: 1,
  jet: (u: number, v: number): ReturnType<IAutoMovieSolidSurface["jet"]> => ({ success: true, value: { p: [u, v, 0], u: [1, 0, 0], v: [0, 1, 0], uu: [0, 0, 0], uv: [0, 0, 0], vv: [0, 0, 0] } }),
};
const point = (t: number): IAutoMovieSolidIntersection.IPoint => ({
  t, s: 0, phi: t, face: 0, y: 0, theta: 0,
  point: [0, 0, 0], tangent: [1, 0, 0], second: [0, 0, 0],
  rate: [0, 1, 0, 0], rate2: [0, 0, 0, 0], angle: Math.PI / 2,
});
/* A traced curve of n points at uniform phase from `start`. */
const curve: IAutoMovieSolidIntersection.ICurve = {
  part: "plane",
  host: "plane",
  parameter: { kind: "phase" },
  points: Array.from({ length: n }, (_: unknown, k: number): IAutoMovieSolidIntersection.IPoint => point(start + (2 * Math.PI * k) / n)),
  winding: 1,
  partWinding: 1,
  at: (): null => null,
};
const join: IAutoMovieSolidJoin.IJoin = {
  curve,
  keep: "outside",
  continuity: "G2",
  rail: () => ({ success: true, value: null }),
  explain: (): null => null,
  column: () => ({ success: true, value: null }),
  loop: () => ({ success: true, value: null }),
  widths: (): IAutoMovieSolidJoin.IJoinWidthsResult => ({ host: 0, part: null }),
};
const input = (part: IAutoMovieSolidJoin.IPartWidth): IAutoMovieSolidJoin.IInput => ({
  part: plane,
  host: plane,
  seed: { s: 0, phi: 0, y: 0, theta: 0 },
  count: n,
  tolerance: 1e-9,
  grazing: 0.01,
  curve,
  width: { part, host: (): number => 3 },
  clamp: true,
});

/* A compose that answers each call from `answers` in turn (the last repeats) and records its inputs. */
function recorder(answers: IAutoMovieSolidJoin.IResult[]): {
  calls: IAutoMovieSolidJoin.IInput[];
  compose: (input: IAutoMovieSolidJoin.IInput) => IAutoMovieSolidJoin.IResult;
} {
  const calls: IAutoMovieSolidJoin.IInput[] = [];
  return {
    calls,
    compose: (given: IAutoMovieSolidJoin.IInput): IAutoMovieSolidJoin.IResult => {
      calls.push(given);
      return answers[Math.min(calls.length, answers.length) - 1]!;
    },
  };
}

describe("solidJoinClampCreate", () => {
  test("composes the input once, unchanged, when the part width is a station", () => {
    const given: IAutoMovieSolidJoin.IInput = input({ type: "station", station: 1 });
    const done: IAutoMovieSolidJoin.IResult = { join, diagnostics: [] };
    const { calls, compose } = recorder([done]);
    assert.equal(solidJoinClampCreate(given, compose), done);
    assert.equal(calls.length, 1);
    assert.equal(calls[0], given);
  });

  test("returns the first join, and a refusal that names no faulty point, without clamping", () => {
    const done: IAutoMovieSolidJoin.IResult = { join, diagnostics: [] };
    const first = recorder([done]);
    assert.equal(solidJoinClampCreate(input((): number => 2), first.compose), done);
    assert.equal(first.calls.length, 1);
    assert.equal(first.calls[0]!.curve, curve);
    const refused: IAutoMovieSolidJoin.IResult = { join: null, faults: [], diagnostics: [] };
    const second = recorder([refused]);
    assert.equal(solidJoinClampCreate(input((): number => 2), second.compose), refused);
    assert.equal(second.calls.length, 1);
  });

  test("shrinks both widths and the lean around a faulty point by a raised cosine", () => {
    const done: IAutoMovieSolidJoin.IResult = { join, diagnostics: [] };
    const { calls, compose } = recorder([{ join: null, faults: [0], diagnostics: [] }, done]);
    assert.equal(solidJoinClampCreate(input((): number => 2), compose), done);
    assert.equal(calls.length, 2);
    const width: IAutoMovieSolidJoin.IInputWidth = calls[1]!.width;
    const sampled = width.part as IAutoMovieSolidJoinWidthLaw;
    assert.equal(sampled.type, "sampled");
    // n / 16 = 2 points to either side, weighted (1 + cos(pi k / 3)) / 2; the interpolating spline meets each knot.
    for (const [k, weight] of [
      [0, 1],
      [1, 0.75],
      [-1, 0.75],
      [2, 0.25],
      [-2, 0.25],
      [16, 0],
    ] satisfies [number, number][]) {
      const t: number = curve.points[(k + n) % n]!.t;
      const factor: number = 1 - (1 - SOLID_JOIN_CLAMP_SHRINK) * weight;
      assert(Math.abs(width.lean!(t) - factor) < 1e-6, `lean at ${k}`);
      assert(Math.abs(sampled.width(t) - 2 * factor) < 2e-6, `part at ${k}`);
      assert(Math.abs(width.host(t) - 3 * factor) < 3e-6, `host at ${k}`);
    }
  });

  test("stops before a factor falls below the least", () => {
    const failing: IAutoMovieSolidJoin.IResult = { join: null, faults: [0], diagnostics: [] };
    const { calls, compose } = recorder([failing]);
    assert.equal(solidJoinClampCreate(input((): number => 2), compose), failing);
    // The fault's factor is SHRINK^s after s shrinkings; the s-th that crosses LEAST is not composed.
    let s: number = 1;
    while (SOLID_JOIN_CLAMP_SHRINK ** s >= SOLID_JOIN_CLAMP_LEAST) s++;
    assert.equal(calls.length, s);
  });
});
