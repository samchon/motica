import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionHumanProp,
  IAutoMovieSoftBodyDomain,
} from "@automovie/interface";

import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { prepareHumanSoftBoundarySeed } from "./prepareHumanSoftBoundarySeed";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const INDEXED_CLOTH: IAutoMovieIndexedSoftCloth = {
  type: "indexed-cloth",
  version: 1,
  units: "meter",
  id: "sheet",
  rest: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  indices: [0, 1, 2],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.25,
    gravity: { x: 0, y: -9.81, z: 0 },
    drag: 0,
    iterations: 2,
    stretchCompliance: 0.01,
    referenceSpeed: 1,
    maxSteps: 4,
  },
  anchors: [],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
  contact: null,
};

const CORD_DOMAIN: IAutoMovieSoftBodyDomain = {
  version: 1,
  units: "meter",
  id: "rope",
  lattice: {
    rows: 3,
    columns: 1,
  },
  rest: [0, 1, 0, 0.5, 1, 0, 1, 1, 0],
  mass: [1, 1, 1],
  solver: {
    fixedStepDuration: 0.5,
    gravity: { x: 0, y: -9.81, z: 0 },
    drag: 0,
    iterations: 2,
    stiffness: { structural: 1, shear: 1, bend: 1 },
    referenceSpeed: 1,
    maxSteps: 4,
  },
  anchors: [
    { id: "a0", particle: 0, position: { x: 0, y: 1, z: 0 }, binding: { kind: "node", node: "rack", offset: { x: 0, y: 1, z: 0 } } },
    { id: "a2", particle: 2, position: { x: 1, y: 1, z: 0 }, binding: { kind: "node", node: "rack", offset: { x: 1, y: 1, z: 0 } } },
  ],
  states: [],
  colliders: [],
  wind: null,
  selfCollision: false,
  contact: null,
};

describe("prepareHumanSoftBoundarySeed", async () => {
  const rack: IAutoMovieMotionHumanProp = {
    subject: "rack",
    fixed: true,
    frame: { position: { x: 2, y: 0, z: 3 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: {},
  };
  const { state } = await standingPerformanceState([rack]);

  test("returns the domain untouched with no spans when no span binding is given", () => {
    const result: NonNullable<ReturnType<typeof prepareHumanSoftBoundarySeed>["value"]> = requireMotionValue(
      prepareHumanSoftBoundarySeed(state, INDEXED_CLOTH, undefined, 2),
    );
    assert.equal(result.seed, INDEXED_CLOTH);
    assert.equal(result.spans, undefined);
  });

  test("refuses a span binding on an indexed cloth that lacks lattice cord endpoints", () => {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareHumanSoftBoundarySeed(
          state,
          INDEXED_CLOTH,
          { id: "line", owner: "rack" },
          2,
    ));
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["parameter", "softSpan", "line"]);
  });

  test("places node-bound cord endpoints into the owner's world frame for every replay step", () => {
    const result: NonNullable<ReturnType<typeof prepareHumanSoftBoundarySeed>["value"]> = requireMotionValue(prepareHumanSoftBoundarySeed(
      state,
      CORD_DOMAIN,
      { id: "line", owner: "rack" },
      2,
    ));
    assert.equal(result.seed, CORD_DOMAIN);
    assert.equal(result.spans?.length, 3);
    for (const span of result.spans!) {
      assert.ok(Math.hypot(span.from.x - 2, span.from.y - 1, span.from.z - 3) < 1e-12);
      assert.ok(Math.hypot(span.to.x - 3, span.to.y - 1, span.to.z - 3) < 1e-12);
    }
  });
});
