import assert from "node:assert/strict";
import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { requireGeometryValue } from "../../test/engine/geometry/requireGeometryValue";
import { requireLoftSample } from "../../test/engine/geometry/requireLoftSample";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieLoftSurfaceJet, IAutoMovieLoftViewFullSource, IAutoMovieSolidSurface, IAutoMovieViewPart } from "@automovie/interface";

import { ConstructionNativeContinuation as Made } from "../../test/engine/construction/ConstructionNativeContinuation";
import { create } from "./create";

// r(y) = 3 + y + y^2 about the y axis over stations 0..1, with ellipse shoulders.
const part: IAutoMovieViewPart = Made.source("circle", 64, 40, 0);
const near = (actual: AutoMovieVector3Tuple, expected: readonly number[]): boolean =>
  actual.every((v: number, i: number): boolean => Math.abs(v - expected[i]!) <= 2e-8);
const KEYS = ["p", "s", "t", "ss", "st", "tt"] as const;

describe("create", () => {
  test("reads the original point and second-order jet of the closed circle", () => {
    const reader: IAutoMovieLoftViewFullSource.IReader = requireGeometryValue(create(part));
    assert.deepEqual(reader.domain, [0, 1]);
    for (const s of [0, 0.125, 0.5, 0.9, 1])
      for (const phi of [-0.31, 0, 0.77, 3.7]) {
        const expected: IAutoMovieLoftSurfaceJet = Made.oracle(s, phi, 1);
        const jet: IAutoMovieSolidSurface.IJet = requireGeometryValue(reader.jet(s, phi));
        [jet.p, jet.u, jet.v, jet.uu, jet.uv, jet.vv].forEach((vector: AutoMovieVector3Tuple, i: number): void =>
          assert.ok(near(vector, expected[KEYS[i]!]), `${KEYS[i]} at ${s}/${phi}`),
        );
        assert.ok(near(requireGeometryValue(reader.point(s, phi)), expected.p), `point at ${s}/${phi}`);
      }
  });

  test("keeps a prepared point reader at its own station across other reads", () => {
    const reader: IAutoMovieLoftViewFullSource.IReader = requireGeometryValue(create(part));
    const held: ReturnType<typeof reader.pointAt> = reader.pointAt(0.5);
    const first: AutoMovieVector3Tuple = requireLoftSample(held, 0.77);
    requireGeometryValue(reader.point(0.125, 3.7));
    requireLoftSample(reader.pointAt(0.9), 0.2);
    assert.deepEqual(requireLoftSample(held, 0.77), first);
    assert.ok(near(first, Made.oracle(0.5, 0.77, 1).p));
    // Repeated and shuffled reads at one station give one point and jet.
    const order: number[] = [0.5, 0.125, 0.5, 0.9, 0.5];
    const points: AutoMovieVector3Tuple[] = order.map((s: number): AutoMovieVector3Tuple => requireGeometryValue(reader.point(s, 1.3)));
    assert.deepEqual(points[0], points[2]);
    assert.deepEqual(points[0], points[4]);
    const jets: IAutoMovieSolidSurface.IJet[] = order.map((s: number): IAutoMovieSolidSurface.IJet => requireGeometryValue(reader.jet(s, 1.3)));
    assert.deepEqual(jets[0], jets[2]);
    assert.deepEqual(jets[0], jets[4]);
  });

  test("refuses a query outside the source domain", () => {
    const reader: IAutoMovieLoftViewFullSource.IReader = requireGeometryValue(create(part));
    for (const s of [-0.01, 1.01]) {
      assert.match(readGeometryRefusal(reader.point(s, 0)), /Full native query is outside its actual source domain\./);
      assert.match(readGeometryRefusal(reader.jet(s, 0)), /Full native query is outside its actual source domain\./);
    }
  });

  test("refuses a part without an admitted direct scalar source", () => {
    assert.match(readGeometryRefusal(create({ ...part, stations: [1, 1] })), /no increasing declared station interval/);
    assert.match(readGeometryRefusal(create({ ...part, fullness: { kind: "girth", girth: part.side.positive } })), /needs an admitted direct scalar source/);
  });

  test("prepares loft tables once across N=10 vs N=200 shuffled point/jet samples and evaluates axis.at once per pointAt (#4835)", () => {
    let stationReads: number = 0;
    let sideReads: number = 0;
    let axisCalls: number = 0;
    const observed: IAutoMovieViewPart = {
      ...part,
      get stations(): IAutoMovieViewPart["stations"] {
        ++stationReads;
        return part.stations;
      },
      get side(): IAutoMovieViewPart["side"] {
        ++sideReads;
        return part.side;
      },
      axis: {
        ...part.axis,
        at: (s: number) => {
          ++axisCalls;
          return part.axis.at(s);
        },
      },
    };
    const first: IAutoMovieLoftViewFullSource.IReader = requireGeometryValue(create(observed));
    const second: IAutoMovieLoftViewFullSource.IReader = requireGeometryValue(create(observed));
    const preparedStations: number = stationReads;
    const preparedSides: number = sideReads;
    assert.ok(preparedStations > 0);
    assert.ok(preparedSides > 0);

    // Sample point() and jet() across N=10 then N=200 repeated/reversed/shuffled/interleaved queries.
    for (const samples of [10, 200]) {
      for (let k: number = 0; k < samples; ++k) {
        const s: number = ((k * 29) % samples) / Math.max(1, samples - 1);
        const phi: number = ((k * 53) % samples) * ((2 * Math.PI) / samples);
        const p1: AutoMovieVector3Tuple = requireGeometryValue(first.point(s, phi));
        const j2: IAutoMovieSolidSurface.IJet = requireGeometryValue(second.jet(1 - s, -phi));
        assert.ok(near(p1, Made.oracle(s, phi, 1).p));
        assert.ok(near(j2.p, Made.oracle(1 - s, -phi, 1).p));
      }
    }
    assert.equal(stationReads, preparedStations);
    assert.equal(sideReads, preparedSides);

    // pointAt(s) evaluates axis.at(s) once regardless of N=10 vs N=200 phase reads.
    axisCalls = 0;
    const ring: ReturnType<typeof first.pointAt> = first.pointAt(0.5);
    assert.equal(axisCalls, 1);
    for (const samples of [10, 200]) {
      for (let k: number = 0; k < samples; ++k) {
        const phi: number = ((k * 41) % samples) * ((2 * Math.PI) / samples);
        assert.ok(near(requireLoftSample(ring, phi), Made.oracle(0.5, phi, 1).p));
      }
    }
    assert.equal(axisCalls, 1);
  });
});
