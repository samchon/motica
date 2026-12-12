import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { EquineBodyPoseLimb } from "../equine-body-placement/EquineBodyPoseLimb";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { prepareBlendEquineLibertyRows } from "./prepareBlendEquineLibertyRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareBlendEquineLibertyRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 39));
  const body = requireArchetypeFixture(prepareEquineBodyPose(horse));
  const nowhere: IAutoMovieVector3 = { x: Number.NaN, y: Number.NaN, z: Number.NaN };
  const anchors = {
    leftFore: body.chains.leftFore[4] ?? nowhere,
    rightFore: body.chains.rightFore[4] ?? nowhere,
    leftHind: body.chains.leftHind[4] ?? nowhere,
    rightHind: body.chains.rightHind[4] ?? nowhere,
  };
  const start: IEquineStanceRowsState = {
    trunk: { rotation: AutoMovieEngineQuaternion.identity(), translation: { x: 0, y: 0, z: 0 } },
    anchors,
  };
  const trunk = (share: number): AutoMovieArchetypeFrame.IMotion => ({
    rotation: AutoMovieEngineQuaternion.identity(),
    translation: { x: 0, y: -share, z: 0 },
  });
  const stepped: IAutoMovieVector3 = AutoMovieEngineVector3.add(anchors.leftHind, { x: 0, y: 0, z: 0.2 });
  const tipped: IAutoMovieVector3 = { x: 0, y: -1, z: 1 };
  const target: Record<"leftFore" | "rightFore" | "leftHind" | "rightHind", EquineBodyPoseLimb> = {
    leftFore: { kind: "folded", chain: body.chains.leftFore, turns: [10, 20, 30, 40] },
    rightFore: { kind: "placed", anchor: anchors.rightFore, fold: 0 },
    leftHind: { kind: "placed", anchor: stepped, fold: 30, direction: tipped },
    rightHind: { kind: "placed", anchor: anchors.rightHind, fold: 0 },
  };
  const blend = prepareBlendEquineLibertyRows(body, start, trunk, target, 12);
  /** The minimum-jerk share. */
  const eased = (u: number): number => 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;

  test("starts on the start: trunk, untucked limbs and hanging tail", (): void => {
    const pose = blend(0);
    assert.deepEqual(pose.trunk, trunk(0));
    assert.equal(pose.tail, 0);
    const folded = pose.limbs.leftFore;
    assert.ok(folded.kind === "folded");
    assert.deepEqual(folded.turns, [0, 0, 0, 0]);
    const placed = pose.limbs.leftHind;
    assert.ok(placed.kind === "placed");
    assert.ok(AutoMovieEngineVector3.distance(placed.anchor, anchors.leftHind) <= 1e-12);
    assert.equal(placed.fold, 0);
  });

  test("keeps an unmoved hoof planted on its anchor at zero fold", (): void => {
    for (const share of [0, 0.3, 1]) {
      const limb = blend(share).limbs.rightFore;
      assert.ok(limb.kind === "placed");
      assert.deepEqual(limb.anchor, anchors.rightFore);
      assert.equal(limb.fold, 0);
    }
  });

  test("eases the trunk and the tail by the minimum-jerk share", (): void => {
    for (const share of [0.2, 0.5, 0.8]) {
      const pose = blend(share);
      assert.ok(Math.abs(pose.trunk.translation.y + eased(share)) <= 1e-12);
      assert.ok(Math.abs((pose.tail ?? Number.NaN) - 12 * eased(share)) <= 1e-12);
    }
  });

  test("tucks a folded limb by twice the share", (): void => {
    const quarter = blend(0.25).limbs.leftFore;
    assert.ok(quarter.kind === "folded");
    const s: number = eased(0.5);
    assert.deepEqual(quarter.turns, [10 * s, 20 * s, 30 * s, 40 * s]);
    const half = blend(0.5).limbs.leftFore;
    assert.ok(half.kind === "folded");
    assert.deepEqual(half.turns, [10, 20, 30, 40]);
  });

  test("swings a stepping hoof on a lifted arc onto its goal", (): void => {
    const mid = blend(0.5).limbs.leftHind;
    assert.ok(mid.kind === "placed");
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(anchors.leftHind, stepped)(0.5);
    assert.ok(AutoMovieEngineVector3.distance(mid.anchor, { ...middle, y: middle.y + 0.05 }) <= 1e-12);
    assert.ok(Math.abs(mid.fold - 15) <= 1e-12);
    const end = blend(1).limbs.leftHind;
    assert.ok(end.kind === "placed");
    assert.ok(AutoMovieEngineVector3.distance(end.anchor, stepped) <= 1e-12);
    assert.equal(end.fold, 30);
    assert.ok(end.direction !== undefined);
    // The terminal bar turned onto the goal's direction, its length kept.
    const flat: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(body.chains.leftHind[4] ?? nowhere, body.chains.leftHind[3] ?? nowhere);
    assert.ok(Math.abs(AutoMovieEngineVector3.length(end.direction) - AutoMovieEngineVector3.length(flat)) <= 1e-9);
    assert.ok(AutoMovieEngineVector3.distance(AutoMovieEngineVector3.normalize(end.direction), AutoMovieEngineVector3.normalize(tipped)) <= 1e-9);
  });

  test("clamps shares outside the blend", (): void => {
    assert.deepEqual(blend(-1).trunk, trunk(0));
    assert.deepEqual(blend(2).trunk, trunk(1));
  });
});
