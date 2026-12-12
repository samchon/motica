import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArticulatedRig, IAutoMovieEntity } from "@automovie/interface";


import { prepareBirdWingJoints } from "./prepareBirdWingJoints";

type Link = "trunk" | "leftShoulder" | "rightShoulder" | "leftTip" | "rightTip";
type Bone = IAutoMovieArticulatedRig.IBone<Link>;

function bone(
  link: Link,
  parent: Link | null,
  x: number,
  joint: Bone["joint"],
): Bone {
  return {
    bone: link,
    parent,
    joint,
    rest: {
      translation: { x, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
  };
}

function hinge(y: number, z: number, maximum: number): Bone["joint"] {
  return {
    type: "revolute",
    axis: { x: 0, y, z },
    limit: { type: "range", min: -maximum, max: maximum },
  };
}

function birdEntity(shoulderLimit: number): IAutoMovieEntity<Link> {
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
        bone("leftShoulder", "trunk", 0.1, hinge(0, 1, shoulderLimit)),
        bone("rightShoulder", "trunk", -0.1, hinge(0, -1, shoulderLimit)),
        bone("leftTip", "leftShoulder", 0.4, hinge(1, 0, 60)),
        bone("rightTip", "rightShoulder", -0.4, hinge(1, 0, 60)),
      ],
    },
  };
}

describe("prepareBirdWingJoints", () => {
  test("maps elevation and signed fold channels to bilateral revolute travels", () => {
    const fitted = prepareBirdWingJoints(birdEntity(45), {
      mode: "flapBound",
      mass: 0.456,
      span: 0.647,
      area: 0.064,
      frequency: 2,
      amplitude: 80,
      duty: 0.5,
      shoulders: { left: "leftShoulder", right: "rightShoulder" },
      folds: {
        left: { link: "leftTip", folded: 50 },
        right: { link: "rightTip", folded: -50 },
      },
    });
    assert.ok(fitted.success);

    const travels = fitted.value({ elevation: -30, sweep: 0, pitch: 0, fold: 0.5, heave: 0 });
    assert.ok(nclose(travels.leftShoulder!, -30, 1e-12));
    assert.ok(nclose(travels.rightShoulder!, -30, 1e-12));
    assert.ok(nclose(travels.leftTip!, 25, 1e-12));
    assert.ok(nclose(travels.rightTip!, -25, 1e-12));
  });

  test("refuses duplicate hinges, non-descendant folds, and travels exceeding hinge limits", () => {
    const duplicate = prepareBirdWingJoints(birdEntity(45), {
      mode: "flap",
      mass: 0.456,
      span: 0.647,
      area: 0.064,
      frequency: 2,
      amplitude: 60,
      duty: 0.5,
      shoulders: { left: "leftShoulder", right: "leftShoulder" },
    });
    assert.equal(duplicate.success, false);
    assert.deepEqual(duplicate.errors.map(({ axis }) => axis), ["wings.shoulders.right"]);

    const wrongTree = prepareBirdWingJoints(birdEntity(45), {
      mode: "flapBound",
      mass: 0.456,
      span: 0.647,
      area: 0.064,
      frequency: 2,
      amplitude: 60,
      duty: 0.5,
      shoulders: { left: "leftShoulder", right: "rightShoulder" },
      folds: {
        left: { link: "rightTip", folded: 40 },
        right: { link: "leftTip", folded: -40 },
      },
    });
    assert.equal(wrongTree.success, false);
    assert.deepEqual(wrongTree.errors.map(({ axis }) => axis), ["wings.folds.left", "wings.folds.right"]);

    const tooWide = prepareBirdWingJoints(birdEntity(25), {
      mode: "flap",
      mass: 0.456,
      span: 0.647,
      area: 0.064,
      frequency: 2,
      amplitude: 80,
      duty: 0.5,
      shoulders: { left: "leftShoulder", right: "rightShoulder" },
    });
    assert.equal(tooWide.success, false);
    assert.deepEqual(tooWide.errors.map(({ axis }) => axis), ["wings.shoulders.left", "wings.shoulders.right"]);
    for (const error of tooWide.errors)
      assert.deepEqual(error.feasible, {
        kind: "range",
        minimum: -25,
        maximum: 25,
        unit: "deg",
      });
  });
});
