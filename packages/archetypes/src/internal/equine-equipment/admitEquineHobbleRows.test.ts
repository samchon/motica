import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import type { IEquineBodyPoseGoal } from "../equine-body-placement/IEquineBodyPoseGoal";
import type { IEquineStanceRowsPlan } from "../equine-footing/IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { placedEquineStanceSupport } from "../equine-footing/placedEquineStanceSupport";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { admitEquineHobbleRows } from "./admitEquineHobbleRows";

const START: IEquineStanceRowsState = {
  trunk: {
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    translation: { x: 0, y: 0, z: 0 },
  },
  anchors: {
    leftFore: { x: 0.25, y: 0, z: 0.625 },
    rightFore: { x: -0.25, y: 0, z: 0.625 },
    leftHind: { x: 0.25, y: 0, z: -0.625 },
    rightHind: { x: -0.25, y: 0, z: -0.625 },
  },
};

const CUE: AutoMovieArchetypeEquineStanceCue.IShift = {
  kind: "shift",
  x: 0,
  y: 0,
  z: 0,
  from: 0,
  entry: 1,
  hold: 0,
  exit: 1,
};

/** A plan whose fores stand 0.3 m apart plus a fifth of a metre per share. */
const PLAN: IEquineStanceRowsPlan = {
  cue: CUE,
  start: START,
  end: START,
  keys: [0.5, 1],
  events: [],
  goal: (share: number): IEquineBodyPoseGoal => ({
    trunk: { ...START.trunk, translation: { x: 0.3 + 0.2 * share, y: 0, z: 0 } },
    limbs: placedEquineStanceSupport(START.anchors),
  }),
};

function apart(goal: IEquineBodyPoseGoal): number {
  return goal.trunk.translation.x;
}

describe("admitEquineHobbleRows", (): void => {
  test("admits a plan whose fores never stand wider than the strap", (): void => {
    assert.equal(requireArchetypeFixture(admitEquineHobbleRows(PLAN, 0.5, apart)), PLAN);
  });

  test("refuses the strap with the widest stance it would need at the first key too wide", (): void => {
    assertArchetypeRefused(admitEquineHobbleRows(PLAN, 0.45, apart), {
      axis: "strap",
      value: 0.45,
      feasible: { kind: "range", minimum: 0.5, maximum: Infinity, unit: "m" },
    });
    assertArchetypeRefused(admitEquineHobbleRows(PLAN, 0.25, apart), {
      axis: "strap",
      feasible: { kind: "range", minimum: 0.3, maximum: Infinity, unit: "m" },
    });
  });
});
