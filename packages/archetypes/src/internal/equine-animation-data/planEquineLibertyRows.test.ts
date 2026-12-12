import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { pointEquineBodyPose } from "../equine-body-placement/pointEquineBodyPose";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD } from "./EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD";
import { planEquineLibertyRows } from "./planEquineLibertyRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("planEquineLibertyRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 49));
  const body = requireArchetypeFixture(prepareEquineBodyPose(horse));
  const nowhere: IAutoMovieVector3 = { x: Number.NaN, y: Number.NaN, z: Number.NaN };
  const start: IEquineStanceRowsState = {
    trunk: { rotation: AutoMovieEngineQuaternion.identity(), translation: { x: 0, y: 0, z: 0 } },
    anchors: {
      leftFore: body.chains.leftFore[4] ?? nowhere,
      rightFore: body.chains.rightFore[4] ?? nowhere,
      leftHind: body.chains.leftHind[4] ?? nowhere,
      rightHind: body.chains.rightHind[4] ?? nowhere,
    },
  };
  const phases = { from: 0, entry: 1, hold: 2, exit: 1 };
  const mid = (a: IAutoMovieVector3 | undefined, b: IAutoMovieVector3 | undefined): IAutoMovieVector3 =>
    AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(a ?? nowhere, b ?? nowhere), 0.5);
  const hips: IAutoMovieVector3 = mid(body.chains.leftHind[0], body.chains.rightHind[0]);
  const shoulders: IAutoMovieVector3 = mid(body.chains.leftFore[0], body.chains.rightFore[0]);

  test("returns to its start, landing the pose at the hold", (): void => {
    for (const cue of [{ kind: "kneel", ...phases }, { kind: "sit", ...phases }, { kind: "bow", side: "left", ...phases }] satisfies Parameters<typeof planEquineLibertyRows>[2][]) {
      const plan = requireArchetypeFixture(planEquineLibertyRows(body, start, cue));
      assert.equal(plan.end, start, cue.kind);
      assert.deepEqual(plan.keys, [0.5, 1], cue.kind);
      assert.deepEqual(plan.events, [{ label: `${cue.kind}On`, entry: true, time: 1 }], cue.kind);
      assert.ok(Math.abs(Math.abs(plan.goal(0).trunk.rotation.w) - 1) <= 1e-12, cue.kind);
    }
  });

  test("kneels both fores about the hips, each carpus folded on the floor", (): void => {
    const plan = requireArchetypeFixture(planEquineLibertyRows(body, start, { kind: "kneel", ...phases }));
    const pose = plan.goal(1);
    assert.ok(AutoMovieEngineVector3.distance(pointEquineBodyPose(pose.trunk, hips), hips) <= 1e-9);
    assert.ok(Math.abs(pose.trunk.rotation.w) < 1);
    const [left, right] = [pose.limbs.leftFore, pose.limbs.rightFore];
    assert.ok(left.kind === "placed" && right.kind === "placed");
    assert.equal(left.fold, EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD);
    assert.equal(right.fold, EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD);
    // The matching forelegs share a support height at the carpus.
    assert.ok(Math.abs(left.anchor.y - right.anchor.y) <= 1e-12);
    for (const limb of ["leftHind", "rightHind"] satisfies ("leftHind" | "rightHind")[]) {
      const planted = pose.limbs[limb];
      assert.ok(planted.kind === "placed");
      assert.ok(AutoMovieEngineVector3.distance(planted.anchor, start.anchors[limb]) <= 1e-12);
    }
  });

  test("bows on one knee, stretching the other fore forward on the ground", (): void => {
    const plan = requireArchetypeFixture(planEquineLibertyRows(body, start, { kind: "bow", side: "left", ...phases }));
    const pose = plan.goal(1);
    const [stretched, knelt] = [pose.limbs.leftFore, pose.limbs.rightFore];
    assert.ok(stretched.kind === "placed" && knelt.kind === "placed");
    assert.equal(knelt.fold, EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD);
    assert.equal(stretched.fold, 0);
    assert.ok(Math.abs(stretched.anchor.y - start.anchors.leftFore.y) <= 1e-12);
    assert.ok(stretched.anchor.z > start.anchors.leftFore.z);
  });

  test("sits about the shoulders, both hinds folded under it and the tail lifted off the floor", (): void => {
    const plan = requireArchetypeFixture(planEquineLibertyRows(body, start, { kind: "sit", ...phases }));
    const pose = plan.goal(1);
    assert.ok(AutoMovieEngineVector3.distance(pointEquineBodyPose(pose.trunk, shoulders), shoulders) <= 1e-9);
    assert.ok(pose.limbs.leftHind.kind === "folded" && pose.limbs.rightHind.kind === "folded");
    for (const limb of ["leftFore", "rightFore"] satisfies ("leftFore" | "rightFore")[]) {
      const planted = pose.limbs[limb];
      assert.ok(planted.kind === "placed");
      assert.ok(AutoMovieEngineVector3.distance(planted.anchor, start.anchors[limb]) <= 1e-12);
    }
    assert.ok(Math.abs(plan.goal(0).tail ?? Number.NaN) <= 1e-12);
  });
});
