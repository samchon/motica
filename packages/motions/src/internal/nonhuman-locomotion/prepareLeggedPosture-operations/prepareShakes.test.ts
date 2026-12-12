import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeDog, AutoMovieArchetypeQuadrupedEntity } from "@automovie/archetypes";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieArticulatedRig, IAutoMovieQuaternion } from "@automovie/interface";

import type { Shake } from "./Shake";
import { prepareShakes } from "./prepareShakes";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";

const entity = AutoMovieArchetypeQuadrupedEntity.of(requireArchetypeFixture(AutoMovieArchetypeDog.create({ cohort: "pet", mass: 22 }, 43)));
type Link = (typeof entity.rig.bones)[number]["bone"];
const bones: Partial<Record<Link, IAutoMovieArticulatedRig.IBone<Link>>> = {};
for (const bone of entity.rig.bones) bones[bone.bone] = bone;
const HEAD: Link = "head";

/** A turn of `degrees` about the link's own +Y. */
function roll(degrees: number): IAutoMovieQuaternion {
  const half: number = (degrees * Math.PI) / 360;
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
}

function close(a: IAutoMovieQuaternion | undefined, b: IAutoMovieQuaternion): void {
  assert.ok(a !== undefined);
  assert.ok(Math.abs(Math.abs(AutoMovieEngineQuaternion.dot(a, b)) - 1) <= 1e-12);
}

function shakes(start: number, end: number, rate: number, links: Link[] = [HEAD]): Shake<Link>[] {
  const result = prepareShakes<Link>([{ links, start, end, rate, amplitude: 20 }], bones, [], 0, 2);
  assert.ok(Array.isArray(result));
  return result;
}

describe("prepareShakes", () => {
  test("rolls by the sinusoid under the squared-sine window", () => {
    // Dickerson, Mills and Hu (2012): at a quarter of a 1 Hz roll in a 1 s
    // window, sin^2(pi/4) x 20 x sin(pi/2) = 10 degrees.
    const [shake] = shakes(0.25, 1.25, 1);
    const poses: Partial<Record<Link, IAutoMovieQuaternion>> = {};
    shake!(0.5, poses);
    close(poses[HEAD], roll(10));
  });

  test("leaves the pose untouched at and outside both window edges", () => {
    const [shake] = shakes(0.25, 1.25, 1);
    for (const t of [0, 0.25, 1.25, 1.5]) {
      const poses: Partial<Record<Link, IAutoMovieQuaternion>> = {};
      shake!(t, poses);
      assert.deepEqual(poses, {});
    }
  });

  test("turns after the link's own pose", () => {
    const [shake] = shakes(0.25, 1.25, 1);
    const base: IAutoMovieQuaternion = roll(30);
    const poses: Partial<Record<Link, IAutoMovieQuaternion>> = { [HEAD]: base };
    shake!(0.5, poses);
    close(poses[HEAD], roll(40));
  });

  test("refuses a window outside the pose, an empty window and a rate of zero", () => {
    for (const [start, end, rate] of [
      [-0.5, 1, 1],
      [0.5, 2.5, 1],
      [1, 1, 1],
      [0.5, 1, 0],
    ] as const) {
      const result: ReturnType<typeof prepareShakes<Link>> = prepareShakes<Link>([{ links: [HEAD], start, end, rate, amplitude: 20 }], bones, [], 0, 2);
      assert.ok(!Array.isArray(result));
      assert.equal(result.axis, "shakes[0]");
    }
  });

  test("refuses a support link and a link named twice", () => {
    const supported = prepareShakes<Link>(
      [{ links: [HEAD], start: 0, end: 1, rate: 1, amplitude: 20 }],
      bones,
      [HEAD],
      0,
      2,
    );
    assert.ok(!Array.isArray(supported));
    assert.equal(supported.axis, "shakes[0].links[0]");
    const twice = prepareShakes<Link>(
      [{ links: [HEAD, HEAD], start: 0, end: 1, rate: 1, amplitude: 20 }],
      bones,
      [],
      0,
      2,
    );
    assert.ok(!Array.isArray(twice));
    assert.equal(twice.axis, "shakes[0].links[1]");
  });
});
