import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { prepareSlackEquineHarness } from "./prepareSlackEquineHarness";

function arcLength(points: readonly IAutoMovieVector3[]): number {
  let sum: number = 0;
  for (let k: number = 1; k < points.length; ++k)
    sum += AutoMovieEngineVector3.distance(points[k - 1]!, points[k]!);
  return sum;
}

function sag(points: readonly IAutoMovieVector3[]): number {
  const from: IAutoMovieVector3 = points[0]!;
  const to: IAutoMovieVector3 = points.at(-1)!;
  const line: (ratio: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(from, to);
  let most: number = 0;
  for (const [k, point] of points.entries()) {
    const chord: IAutoMovieVector3 = line(k / (points.length - 1));
    most = Math.max(most, chord.y - point.y);
  }
  return most;
}

describe("prepareSlackEquineHarness", (): void => {
  test("lays a taut strap straight when the chord reaches its length", (): void => {
    const lay = prepareSlackEquineHarness(Math.hypot(2, 0.5), 5);
    const points: IAutoMovieVector3[] = requireArchetypeFixture(lay(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0.5, z: 2 },
    ));
    assert.equal(points.length, 5);
    assert.deepEqual(points[0], { x: 0, y: 1, z: 0 });
    assert.deepEqual(points.at(-1), { x: 0, y: 0.5, z: 2 });
    for (const [k, point] of points.entries()) {
      const u: number = k / 4;
      assert.ok(Math.abs(point.y - (1 - 0.5 * u)) < 1e-12, `point ${k} y`);
      assert.ok(Math.abs(point.z - 2 * u) < 1e-12, `point ${k} z`);
    }
    assert.ok(Math.abs(arcLength(points) - Math.hypot(2, 0.5)) < 1e-12);
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations The straight chord minimizes path length between two fixed endpoints, so no two-metre trace can reach this 2.01 m span.
   */
  test("refuses a trace when even its straight chord exceeds its length", (): void => {
    const lay = prepareSlackEquineHarness(2, 5);
    const refused = lay({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 2.01 });
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    const [error] = refused.errors;
    assert.ok(error?.domain === "archetype" && error.feasible?.kind === "range");
    assert.equal(error.axis, "length");
    assert.equal(error.feasible.minimum, 2.01);
  });

  test("keeps a slack strap's arc length at its declared length", (): void => {
    const length: number = 3;
    // A trace's working slack: the chord a few centimetres short.
    const slack: IAutoMovieVector3[] = requireArchetypeFixture(prepareSlackEquineHarness(length, 9)(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 1, z: length - 0.05 },
    ));
    assert.deepEqual(slack[0], { x: 0, y: 1, z: 0 });
    assert.deepEqual(slack.at(-1), { x: 0, y: 1, z: length - 0.05 });
    assert.ok(
      Math.abs(arcLength(slack) - length) < 1e-3,
      `arc length ${arcLength(slack)} of ${length}`,
    );
    assert.ok(sag(slack) > 0, "the slack strap hangs below its chord");
    // The solver conserves the true curve's length; the laid polyline
    // converges onto it as the point count grows.
    const deep = (count: number): number =>
      Math.abs(
        arcLength(
          requireArchetypeFixture(prepareSlackEquineHarness(length, count)(
            { x: 0, y: 1, z: 0 },
            { x: 0, y: 1, z: 2 },
          )),
        ) - length,
      );
    const coarse: number = deep(9);
    const fine: number = deep(65);
    assert.ok(fine < 3e-4, `deep slack arc error ${fine} at 65 points`);
    assert.ok(
      fine < coarse / 16,
      `arc error ${coarse} at 9 points does not converge quadratically (${fine} at 65)`,
    );
  });

  test("grows the sag continuously as the ends close, with no jump at taut", (): void => {
    const length: number = 3;
    const lay = prepareSlackEquineHarness(length, 9);
    // A micrometre of slack hangs millimetres deep: the catenary meets the
    // taut line with no finite step.
    const near: number = sag(
      requireArchetypeFixture(lay({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: length - 1e-6 })),
    );
    assert.ok(near > 0 && near < 0.005, `near-taut sag ${near}`);
    let previous: number = near;
    for (
      let chord: number = length - 1e-6;
      chord > length - 0.5;
      chord -= 0.05
    ) {
      const points: IAutoMovieVector3[] = requireArchetypeFixture(lay(
        { x: 0, y: 1, z: 0 },
        { x: 0, y: 1, z: chord },
      ));
      const drop: number = sag(points);
      assert.ok(drop >= previous - 1e-9, `sag shrinks at chord ${chord}`);
      assert.ok(Math.abs(arcLength(points) - length) < 1e-2);
      previous = drop;
    }
    assert.ok(previous > 0.1, "a half metre of slack visibly sags");
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Reads the polyline actually delivered at horizontal spans with different slack and one vertical fold.
   * @evidence contracts/development/testing.md#independent-expectations Both original endpoints and the declared three-metre length must be preserved under the stated one-millimetre error bound.
   */
  test("bounds the delivered arc at the same physical accuracy as slack grows", (): void => {
    const from: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const length: number = 3;
    const limit: number = 0.001;
    const lay = prepareSlackEquineHarness(length, 9, limit);
    const targets: readonly IAutoMovieVector3[] = [
      { ...from, z: 2 },
      { ...from, z: 2.8 },
      { ...from, y: 0.4 },
    ];
    const unsplit: IAutoMovieVector3[] = requireArchetypeFixture(prepareSlackEquineHarness(length, 9)(
      from,
      targets[0]!,
    ));
    assert.ok(arcLength(unsplit) < length - limit);
    for (const to of targets) {
      const span: number = AutoMovieEngineVector3.distance(from, to);
      const points: IAutoMovieVector3[] = requireArchetypeFixture(lay(from, to));
      assert.deepEqual(points[0], from);
      assert.deepEqual(points.at(-1), to);
      assert.ok(Math.abs(arcLength(points) - length) <= limit, `span ${span}`);
    }
  });
});
