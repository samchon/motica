import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionFlight } from "@automovie/engine";
import type { IAutoMovieArticulatedRig, IAutoMovieEntity } from "@automovie/interface";


import { bindWings } from "./bindWings";

type Link = "trunk" | "leftShoulder" | "rightShoulder";
type Bone = IAutoMovieArticulatedRig.IBone<Link>;

function bird(): IAutoMovieEntity<Link> {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const bone = (link: Link, parent: Link | null, x: number, joint: Bone["joint"]): Bone => ({
    bone: link,
    parent,
    joint,
    rest: { translation: { x, y: 0, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
  });
  return {
    id: "bird",
    profile: null,
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
    rig: {
      id: "bird-rig",
      bones: [
        bone("trunk", null, 0, { type: "fixed" }),
        bone("leftShoulder", "trunk", 0.1, {
          type: "revolute",
          axis: { x: 0, y: 0, z: 1 },
          limit: { type: "range", min: -45, max: 45 },
        }),
        bone("rightShoulder", "trunk", -0.1, {
          type: "revolute",
          axis: { x: 0, y: 0, z: -1 },
          limit: { type: "range", min: -45, max: 45 },
        }),
      ],
    },
  };
}

describe("bindWings", () => {
  const course = AutoMovieEngineMotionFlight.prepare({
    start: {
      time: 4,
      position: { x: 0, y: 2, z: 0 },
      heading: 0,
      climb: 0,
      speed: 3,
    },
    legs: [{ type: "climb", length: 6, angle: 0, speed: 3 }],
    acceleration: 2,
    deceleration: 2,
  });
  if (!course.success) throw new Error(course.errors.map(({ reason }) => reason).join("\n"));

  test("binds flapping wingbeat cycles on the course clock and clamps out-of-window reads", () => {
    const bound = bindWings(
      {
        entity: bird(),
        wings: {
          mode: "flap",
          mass: 0.456,
          span: 0.647,
          area: 0.064,
          frequency: 2,
          amplitude: 60,
          duty: 0.5,
          shoulders: { left: "leftShoulder", right: "rightShoulder" },
        },
      },
      course.value,
    );
    assert.ok(bound.success);

    assert.equal(bound.value.cycles.length, 1);
    assert.equal(bound.value.cycles[0]!.name, "wingbeat");
    assert.deepEqual(bound.value.instants, [{ name: "leg1Start", time: 4 }]);
    assert.ok(nclose(bound.value.pose(4.25).travels.leftShoulder!, -30, 1e-9));
    assert.deepEqual(bound.value.pose(2).travels, bound.value.pose(4).travels);
  });

  test("emits empty travels and no wingbeat cycle during steady glide", () => {
    const bound = bindWings(
      {
        entity: bird(),
        wings: {
          mode: "glide",
          mass: 0.456,
          span: 0.647,
          area: 0.064,
          amplitude: 0,
          duty: 0.5,
          shoulders: { left: "leftShoulder", right: "rightShoulder" },
        },
      },
      course.value,
    );
    assert.ok(bound.success);

    assert.deepEqual(bound.value.cycles, []);
    assert.deepEqual(bound.value.pose(5).travels, {});
  });
});
