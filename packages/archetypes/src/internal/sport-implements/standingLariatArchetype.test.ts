import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeLariat } from "../../sport/AutoMovieArchetypeLariat";
import { requireArchetypeFinding } from "../test/archetypes/requireArchetypeFinding";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { standingLariatArchetype } from "./standingLariatArchetype";

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

function polyline(points: IAutoMovieVector3[]): number {
  let sum: number = 0;
  for (let k: number = 1; k < points.length; ++k) {
    const [a, b] = [points[k - 1], points[k]];
    assert(a !== undefined && b !== undefined, `point ${k}`);
    sum += AutoMovieEngineVector3.distance(a, b);
  }
  return sum;
}

function point(points: IAutoMovieVector3[], k: number): IAutoMovieVector3 {
  const p: IAutoMovieVector3 | undefined = points[k];
  assert(p !== undefined, `point ${k}`);
  return p;
}

describe("standingLariatArchetype", (): void => {
  const from: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 1.2, 0);
  // The ends lie 10 m apart at one height.
  const to: IAutoMovieVector3 = AutoMovieEngineVector3.create(6, 1.2, 8);

  test("keeps the catenary finding when a slack rope would drop below finite coordinates", (): void => {
    const bottom: IAutoMovieVector3 = { x: 0, y: -Number.MAX_VALUE, z: 0 };
    const result: ReturnType<typeof standingLariatArchetype> =
      standingLariatArchetype(bottom, bottom, Number.MAX_VALUE);
    assert.equal(result.value, null);
    const error: ReturnType<typeof requireArchetypeFinding> = requireArchetypeFinding(result);
    assert.equal(error.axis, "length");
    assert.equal(error.source?.domain, "constraint");
    assert.equal(error.source?.reason, error.reason);
  });

  test("runs a rope no longer than the ends' distance straight between them, taut and unsagging", (): void => {
    for (const length of [10, 9.5]) {
      const standing: AutoMovieArchetypeLariat.IStanding = requireArchetypeFixture(standingLariatArchetype(from, to, length, 8));
      assert.equal(standing.taut, true);
      assert.equal(standing.sag, 0);
      assert.equal(standing.points.length, 9);
      standing.points.forEach((p: IAutoMovieVector3, k: number): void => {
        const expected: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(from, to)(k / 8);
        near(AutoMovieEngineVector3.distance(p, expected), 0, 1e-12, `point ${k} on the line`);
      });
    }
  });

  test("hangs a longer rope from end to end below the line between them, at equal arc steps", (): void => {
    const standing: AutoMovieArchetypeLariat.IStanding = requireArchetypeFixture(standingLariatArchetype(from, to, 12, 64));
    assert.equal(standing.taut, false);
    near(AutoMovieEngineVector3.distance(point(standing.points, 0), from), 0, 1e-12, "first end");
    near(AutoMovieEngineVector3.distance(point(standing.points, 64), to), 0, 1e-12, "far end");
    for (let k: number = 1; k < 64; ++k) assert(point(standing.points, k).y < 1.2, `point ${k} below the line`);
    // Equal arc steps along a smooth curve make the chords nearly equal.
    const steps: number[] = standing.points.slice(1).map((p: IAutoMovieVector3, k: number): number => AutoMovieEngineVector3.distance(point(standing.points, k), p));
    near(Math.max(...steps) - Math.min(...steps), 0, 12 / 64 / 100, "equal steps");
  });

  test("keeps the rope's length, as fine polylines converge to it", (): void => {
    for (const length of [10.01, 10.4, 20, 100]) {
      const coarse: number = polyline(requireArchetypeFixture(standingLariatArchetype(from, to, length, 64)).points);
      const fine: number = polyline(requireArchetypeFixture(standingLariatArchetype(from, to, length, 1024)).points);
      assert(coarse < fine && fine <= length + 1e-9, `length ${length}: polylines run short of the arc`);
      near(fine, length, (length - coarse) / 100, `length ${length}`);
    }
  });

  test("sags as the catenary of its length: the vertex radius from sag and length reproduces the span", (): void => {
    // For a level catenary of span c, length L and sag s: a = (L²/4 − s²) / (2s), and c = 2a·asinh(L / (2a)).
    for (const length of [10.4, 15, 40]) {
      const s: number = requireArchetypeFixture(standingLariatArchetype(from, to, length)).sag;
      const a: number = ((length * length) / 4 - s * s) / (2 * s);
      near(2 * a * Math.asinh(length / (2 * a)), 10, 1e-9, `length ${length}`);
    }
  });

  test("hangs a rope between coincident ends doubled, its fold half the length below them", (): void => {
    const standing: AutoMovieArchetypeLariat.IStanding = requireArchetypeFixture(standingLariatArchetype(from, from, 3, 16));
    assert.equal(standing.taut, false);
    near(standing.sag, 1.5, 1e-12, "sag");
    near(AutoMovieEngineVector3.distance(point(standing.points, 8), AutoMovieEngineVector3.create(0, 1.2 - 1.5, 0)), 0, 1e-12, "the fold");
    near(polyline(standing.points), 3, 1e-12, "the doubled rope's length");
  });

  test("hangs a slack rope between ends one above the other doubled, its sag the fold's drop below their middle", (): void => {
    const top: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 3.2, 0);
    const standing: AutoMovieArchetypeLariat.IStanding = requireArchetypeFixture(standingLariatArchetype(top, from, 4, 16));
    // 2 m apart with 4 m of rope: the fold hangs (4 − 2) / 2 = 1 m below the lower end, 3 m along the rope from the top: the twelfth of sixteen samples.
    near(point(standing.points, 12).y, 1.2 - 1, 1e-12, "fold");
    near(Math.min(...standing.points.map((p: IAutoMovieVector3): number => p.y)), 1.2 - 1, 1e-12, "nothing below the fold");
    near(standing.sag, (3.2 + 1.2) / 2 - point(standing.points, 8).y, 1e-12, "sag below the middle");
  });

  test("leaves a rope of no length at coincident ends a point, taut", (): void => {
    const standing: AutoMovieArchetypeLariat.IStanding = requireArchetypeFixture(standingLariatArchetype(from, from, 0, 4));
    assert.equal(standing.taut, true);
    assert.equal(standing.sag, 0);
    for (const p of standing.points) assert.deepEqual(p, from);
  });

  test("draws the lariat's 16 segments by default", (): void => {
    assert.equal(requireArchetypeFixture(standingLariatArchetype(from, to, 11)).points.length, 17);
  });
});
