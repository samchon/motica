import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineComfortCue } from "../../animals/AutoMovieArchetypeEquineComfortCue";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { pointEquineBodyPose } from "../equine-body-placement/pointEquineBodyPose";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { EQUINE_COMFORT_SHAKE } from "./EQUINE_COMFORT_SHAKE";
import { shakeEquineComfortRows } from "./shakeEquineComfortRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("shakeEquineComfortRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 41));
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
  const cue: AutoMovieArchetypeEquineComfortCue.IShake = { kind: "shake", from: 0, entry: 0.5, hold: 1, exit: 0.5 };
  const plan = shakeEquineComfortRows(body, start, cue);
  // Three shakes a second over a one-second hold.
  const cycles: number = Math.round(cue.hold * EQUINE_COMFORT_SHAKE.hertz);
  const hold = plan.hold;
  assert.ok(hold !== undefined);
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieArchetypeQuadrupedBody.LIMBS.reduce(
      (sum: IAutoMovieVector3, limb: AutoMovieArchetypeQuadrupedBody.Limb): IAutoMovieVector3 => AutoMovieEngineVector3.add(sum, body.chains[limb][0] ?? nowhere),
      { x: 0, y: 0, z: 0 },
    ),
    1 / 4,
  );

  test("returns to its start with a fixed goal and no events", (): void => {
    assert.equal(plan.cue, cue);
    assert.equal(plan.start, start);
    assert.equal(plan.end, start);
    assert.deepEqual(plan.keys, [1]);
    assert.deepEqual(plan.events, []);
    assert.equal(plan.fixedGoal, true);
    assert.deepEqual(plan.goal(0.3).trunk, start.trunk);
  });

  test("rolls whole cycles about the mean limb root through the hold", (): void => {
    for (const t of [0, 0.1, 0.37, 0.8]) {
      const pose = hold(t);
      assert.ok(AutoMovieEngineVector3.distance(pointEquineBodyPose(pose.trunk, pivot), pivot) <= 1e-9, `t = ${t}`);
      for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
        const state = pose.limbs[limb];
        assert.ok(state.kind === "placed" && state.anchor === start.anchors[limb]);
      }
    }
    for (const t of [0, cue.hold]) {
      const pose = hold(t);
      assert.ok(Math.abs(Math.abs(pose.trunk.rotation.w) - 1) <= 1e-12, `t = ${t}`);
    }
  });

  test("peaks at the declared roll a quarter cycle in", (): void => {
    const peak = hold(cue.hold / (4 * cycles)).trunk.rotation;
    const degrees: number = (2 * Math.acos(Math.min(1, Math.abs(peak.w))) * 180) / Math.PI;
    assert.ok(Math.abs(degrees - EQUINE_COMFORT_SHAKE.roll) <= 1e-9);
    // About the long axis, +Z, under an unturned heading.
    assert.ok(Math.abs(peak.x) <= 1e-12 && Math.abs(peak.y) <= 1e-12);
  });
});
