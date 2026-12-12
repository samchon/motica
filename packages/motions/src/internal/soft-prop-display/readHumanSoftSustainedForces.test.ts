import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { readHumanSoftSustainedForces } from "./readHumanSoftSustainedForces";

const DOMAIN: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  units: "meter",
  id: "cloth",
  rest: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  indices: [0, 1, 2],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.5,
    gravity: { x: 0, y: -9.81, z: 0 },
    drag: 0,
    iterations: 2,
    stretchCompliance: 0.01,
    referenceSpeed: 1,
    maxSteps: 4,
  },
  anchors: [
    { id: "a0", particle: 0, position: { x: 0, y: 0, z: 0 }, binding: { kind: "actor-bone", actor: "actor", bone: "leftHand", offset: { x: 0, y: 0, z: 0 } } },
  ],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
  contact: null,
};

describe("readHumanSoftSustainedForces", async () => {
  const cloth: IAutoMovieMotionHumanProp = {
    subject: "cloth",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
    soft: DOMAIN,
  };
  const rigid: IAutoMovieMotionHumanProp = {
    subject: "brick",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
  };
  const { state } = await standingPerformanceState([rigid, cloth]);
  const clothState = state.props.find(({ prop }) => prop.subject === "cloth")!;
  clothState.soft = { success: true, value: {
    dt: 0.5,
    steps: [new Float64Array(9), new Float64Array(9)],
    hands: [
      { person: "actor", side: "left" },
      { person: "actor", side: "right" },
    ],
    loads: [
      [{ x: 0, y: -12, z: 0 }, { x: 0, y: -8, z: 0 }],
      [{ x: 0, y: -14, z: 0 }, { x: 0, y: -6, z: 0 }],
    ],
  } };
  // Include a duplicate grip on the already-anchored left hand, a bone-attached grip (skipped),
  // and a distinct right-hand grip window.
  clothState.grips = [
    { subject: "actor", side: "left", start: 0.2, end: 1.0, offset: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
    { subject: "actor", side: "right", bone: "chest", start: 0.2, end: 1.0, offset: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
    { subject: "actor", side: "right", start: 0.5, end: 1.5, offset: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
  ];

  test("emits full-performance forces for anchored hands and deduplicated grip-window forces for unanchored hands", () => {
    const forces = readHumanSoftSustainedForces(state);
    assert.equal(forces.length, 2);

    const [anchoredLeft, grippedRight] = forces;
    assert.equal(anchoredLeft!.subject, "actor");
    assert.deepEqual(anchoredLeft!.at, { type: "region", region: "palmLeft" });
    assert.equal(anchoredLeft!.start, 0);
    assert.equal(anchoredLeft!.end, state.end);
    assert.equal(anchoredLeft!.force.type, "rule");
    if (anchoredLeft!.force.type === "rule")
      assert.deepEqual(anchoredLeft!.force.read(0.6), { x: 0, y: -14, z: 0 });

    assert.equal(grippedRight!.subject, "actor");
    assert.deepEqual(grippedRight!.at, { type: "region", region: "palmRight" });
    assert.equal(grippedRight!.start, 0.5);
    assert.equal(grippedRight!.end, 1.5);
    assert.equal(grippedRight!.force.type, "rule");
    if (grippedRight!.force.type === "rule")
      assert.deepEqual(grippedRight!.force.read(0.6), { x: 0, y: -6, z: 0 });
  });
});
