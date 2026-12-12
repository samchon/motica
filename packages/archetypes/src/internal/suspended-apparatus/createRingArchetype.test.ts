import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createRingArchetype } from "./createRingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The AIBA technical guide, metres: a 6.10 m square inside the ropes, the canvas 1 m up, an 85 cm apron, four 4 cm ropes at 40, 70, 100 and 130 cm. */
const SIZE: number = 6.1;
const PLATFORM: number = 1;
const APRON: number = 0.85;
const ROPE: number = 0.04;
const LEVELS: number[] = [0.4, 0.7, 1, 1.3];
const SIDES = ["north", "south", "east", "west"] satisfies ("north" | "south" | "east" | "west")[];

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createRingArchetype", (): void => {
  test("raises the canvas on a platform reaching the apron beyond the ropes", (): void => {
    const ring = requireArchetypeFixture(createRingArchetype({}, 1));
    near(archetypeExtent(ring, "y", ["platform"]).low, 0, "platform on the floor");
    near(archetypeExtent(ring, "y", ["platform"]).high, PLATFORM, "canvas height");
    near(archetypeExtent(ring, "x", ["platform"]).size, SIZE + 2 * APRON, "platform width");
    near(archetypeExtent(ring, "z", ["platform"]).size, SIZE + 2 * APRON, "platform depth");
    const canvas = ring.affordance("canvas");
    near(canvas.frame.translation.y, PLATFORM, "canvas surface");
    assert.equal(canvas.width, SIZE);
    assert.equal(canvas.depth, SIZE);
  });

  test("stands a post at each corner of the square from the canvas to the top rope", (): void => {
    const ring = requireArchetypeFixture(createRingArchetype({}, 2));
    for (const [id, x, z] of [
      ["corner1", 1, 1],
      ["corner2", -1, 1],
      ["corner3", -1, -1],
      ["corner4", 1, -1],
    ] satisfies ["corner1" | "corner2" | "corner3" | "corner4", number, number][]) {
      const post = `${id}Post`;
      near((archetypeExtent(ring, "x", [post]).low + archetypeExtent(ring, "x", [post]).high) / 2, (x * SIZE) / 2, `${post} x`);
      near((archetypeExtent(ring, "z", [post]).low + archetypeExtent(ring, "z", [post]).high) / 2, (z * SIZE) / 2, `${post} z`);
      near(archetypeExtent(ring, "y", [post]).low, PLATFORM, `${post} on the canvas`);
      near(archetypeExtent(ring, "y", [post]).high, PLATFORM + LEVELS[3], `${post} top`);
      near(ring.affordance(id).frame.translation.y, PLATFORM + LEVELS[3], `${id} on the post's top`);
    }
  });

  test("strings four ropes along every side at the guide's heights, post to post", (): void => {
    const ring = requireArchetypeFixture(createRingArchetype({}, 3));
    for (const side of SIDES)
      LEVELS.forEach((level: number, k: number): void => {
        const rope: string = `${side}Rope${k + 1}`;
        const y = archetypeExtent(ring, "y", [rope]);
        near((y.low + y.high) / 2, PLATFORM + level, `${rope} height`);
        near(y.size, ROPE, `${rope} thickness`);
        const along: "x" | "z" = side === "north" || side === "south" ? "x" : "z";
        const across: "x" | "z" = along === "x" ? "z" : "x";
        assert(archetypeExtent(ring, along, [rope]).size >= SIZE - 1e-9, `${rope} spans the side`);
        const sign: number = side === "north" || side === "east" ? 1 : -1;
        near((archetypeExtent(ring, across, [rope]).low + archetypeExtent(ring, across, [rope]).high) / 2, (sign * SIZE) / 2, `${rope} on its side`);
      });
  });

  test("offers each side's top rope to the hands, facing into the ring", (): void => {
    const ring = requireArchetypeFixture(createRingArchetype({}, 4));
    for (const [id, x, z] of [
      ["northRope", 0, 1],
      ["southRope", 0, -1],
      ["eastRope", 1, 0],
      ["westRope", -1, 0],
    ] satisfies ["northRope" | "southRope" | "eastRope" | "westRope", number, number][]) {
      const rope = ring.affordance(id);
      assert.deepEqual(rope.frame.translation, { x: (x * SIZE) / 2, y: PLATFORM + LEVELS[3], z: (z * SIZE) / 2 });
      const out = AutoMovieEngineQuaternion.rotateVector(rope.frame.rotation, AutoMovieEngineVector3.create(0, 1, 0));
      near(out.x, -x, `${id} faces in along x`);
      near(out.z, -z, `${id} faces in along z`);
      assert.equal(rope.aperture, ROPE);
      assert.equal(rope.length, SIZE);
    }
  });
});
