import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createRaceRailArchetype } from "./createRaceRailArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 1e-9;

/** A rod's two ends, from its centre, Y axis and length. */
function ends(part: IAutoMovieModelPart): [IAutoMovieVector3, IAutoMovieVector3] {
  assert.ok(part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder" && part.transform !== null, part.id);
  const half = AutoMovieEngineQuaternion.rotateVector(part.transform.rotation, { x: 0, y: part.geometry.shape.height / 2, z: 0 });
  const { x, y, z } = part.transform.translation;
  return [
    { x: x - half.x, y: y - half.y, z: z - half.z },
    { x: x + half.x, y: y + half.y, z: z + half.z },
  ];
}

function same(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= ROUNDING;
}

function rods(rail: AutoMovieArchetype, prefix: string): IAutoMovieModelPart[] {
  return rail.parts.filter(({ id }) => new RegExp(`^${prefix}\\d+$`).test(id));
}

test("closes the rail into one loop of segments, each running from a post's top to the next", (): void => {
  const rail = requireArchetypeFixture(createRaceRailArchetype({}, 2));
  const height: number | undefined = rail.dimensions.height;
  assert.ok(height !== undefined);
  const posts = rods(rail, "post");
  const segments = rods(rail, "rail");
  assert.ok(posts.length >= 3);
  assert.equal(segments.length, posts.length);
  posts.forEach((post, k): void => {
    const [foot, top] = ends(post);
    assert.ok(Math.abs(foot.y) <= ROUNDING && Math.abs(top.y - height) <= ROUNDING, post.id);
    const segment = segments[k];
    const following = posts[(k + 1) % posts.length];
    assert.ok(segment !== undefined && following !== undefined);
    const [from, to] = ends(segment);
    const next: IAutoMovieVector3 = ends(following)[1];
    assert.ok((same(from, top) && same(to, next)) || (same(to, top) && same(from, next)), segment.id);
  });
});

test("weighs the posts' unit mass once per post and starts at the first post's foot", (): void => {
  const rail = requireArchetypeFixture(createRaceRailArchetype({}, 2));
  const mass: number | undefined = rail.dimensions.mass;
  assert.ok(mass !== undefined);
  const posts = rods(rail, "post");
  assert.ok(Math.abs((rail.body?.mass ?? NaN) - mass * posts.length) <= ROUNDING * mass * posts.length);
  const start = rail.affordances.find(({ id }) => id === "start");
  const first = posts[0];
  assert.ok(start !== undefined && first !== undefined);
  assert.ok(same(start.frame.translation, ends(first)[0]));
});
