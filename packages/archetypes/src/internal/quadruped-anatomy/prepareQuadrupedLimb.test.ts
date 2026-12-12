import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IQuadrupedLimbPrepared } from "./IQuadrupedLimbPrepared";
import { prepareQuadrupedLimb } from "./prepareQuadrupedLimb";

const OWNER = { archetype: "horse", path: "$input.animal.limbs.leftFore" };

function limb(source: readonly IAutoMovieVector3[], fore: boolean): IQuadrupedLimbPrepared {
  return requireArchetypeFixture(prepareQuadrupedLimb(source, fore, undefined, OWNER));
}

/** Five sagittal controls hanging straight down, one link per `scale`. */
function straight(scale: number): IAutoMovieVector3[] {
  return [4, 3, 2, 1, 0].map(
    (index: number): IAutoMovieVector3 => ({ x: 0, y: index * scale, z: 0 }),
  );
}

function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

describe("QuadrupedLimb.prepare", (): void => {
  test("bands the reach from the upper link against the lower three", (): void => {
    // One upper link against a straight lower carriage of three spans their
    // difference to their sum: two to four link lengths.
    assert.deepEqual(limb(straight(1), true).range(0), {
      minimum: 2,
      maximum: 4,
    });
  });

  test("keeps the reach band at large and subnormal scales", (): void => {
    const large = limb(straight(2.5e306), true).range(0);
    assert.ok(Math.abs(large.minimum / 5e306 - 1) <= 1e-15);
    assert.ok(Math.abs(large.maximum / 1e307 - 1) <= 1e-15);
    assert.deepEqual(limb(straight(Number.MIN_VALUE), true).range(0), {
      minimum: 2 * Number.MIN_VALUE,
      maximum: 4 * Number.MIN_VALUE,
    });
  });

  test("solves five controls that keep the root, the goal and every length", (): void => {
    const prepared: IQuadrupedLimbPrepared = limb(straight(1), true);
    const root: IAutoMovieVector3 = { x: 0, y: 4, z: 0 };
    const goal: IAutoMovieVector3 = { x: 0, y: 4 - 3 * Math.cos(0.3), z: 3 * Math.sin(0.3) };
    const solved: IAutoMovieVector3[] = prepared.solve(root, goal, 10);
    assert.equal(solved.length, 5);
    assert.deepEqual(solved[0], root);
    assert.deepEqual(solved[4], goal);
    assert.notEqual(solved[0], root, "the root is copied");
    solved.reduce((previous: IAutoMovieVector3, next: IAutoMovieVector3): IAutoMovieVector3 => {
      assert.ok(Math.abs(distance(previous, next) - 1) <= 1e-12);
      return next;
    });
    for (const point of solved) assert.equal(point.x, 0);
  });

  test("refuses a goal outside the folded band", (): void => {
    const prepared: IQuadrupedLimbPrepared = limb(straight(1), true);
    const root: IAutoMovieVector3 = { x: 0, y: 4, z: 0 };
    for (const y of [4 - 1.5, 4 - 4.5])
      assert.throws(
        (): unknown => prepared.solve(root, { x: 0, y, z: 0 }, 0),
        RangeError,
      );
  });

  test("refuses controls that cannot form a planar four-bar chain", (): void => {
    const points: IAutoMovieVector3[] = straight(1);
    const [root] = points;
    assert.ok(root !== undefined, "the limb has a root");
    for (const [source, path, value] of [
      [points.slice(1), OWNER.path, 4],
      [[root, root, ...points.slice(2)], `${OWNER.path}[1]`, 0],
      [points.map((point: IAutoMovieVector3, index: number): IAutoMovieVector3 =>
        index === 2 ? { ...point, x: 1e-6 } : point,
      ), `${OWNER.path}[2].x`, 1e-6],
    ] as const) {
      const refused = prepareQuadrupedLimb(source, true, undefined, OWNER);
      assert.ok(!refused.success);
      assert.equal(refused.value, null);
      assert.deepEqual(refused.errors.map((error) => [error.path, error.value]), [[path, value]]);
    }
  });

  test("solves an oriented terminal from the endpoint less the last bar", (): void => {
    const prepared: IQuadrupedLimbPrepared = limb(straight(1), false);
    const oriented = prepared.oriented({ x: 0, y: -2, z: 0 });
    const endpoint: IAutoMovieVector3 = { x: 0, y: 1.5, z: 0.5 };
    assert.deepEqual(oriented.target(endpoint), { x: 0, y: 2.5, z: 0.5 });
    const solved: IAutoMovieVector3[] = oriented.solve(
      { x: 0, y: 4, z: 0 },
      endpoint,
      0,
    );
    assert.deepEqual(solved[3], { x: 0, y: 2.5, z: 0.5 });
    assert.deepEqual(solved[4], endpoint);
  });

  test("refuses a lateral or empty terminal direction", (): void => {
    const prepared: IQuadrupedLimbPrepared = limb(straight(1), false);
    assert.throws((): unknown => prepared.oriented({ x: 1, y: -1, z: 0 }), RangeError);
    assert.throws((): unknown => prepared.oriented({ x: 0, y: 0, z: 0 }), RangeError);
  });
});
