import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionSampling, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineComfortCue } from "../../animals/AutoMovieArchetypeEquineComfortCue";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { pointEquineBodyPose } from "../equine-body-placement/pointEquineBodyPose";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { EQUINE_COMFORT_LOAD } from "./EQUINE_COMFORT_LOAD";
import { EQUINE_COMFORT_REST } from "./EQUINE_COMFORT_REST";
import { restEquineComfortRows } from "./restEquineComfortRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("restEquineComfortRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 43));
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
  const cue: AutoMovieArchetypeEquineComfortCue.IRest = { kind: "rest", side: "left", from: 0, entry: 1, hold: 2, exit: 1 };
  const plan = restEquineComfortRows(body, start, cue);

  test("returns to its start, keyed at the load, halfway and the hold", (): void => {
    assert.equal(plan.cue, cue);
    assert.equal(plan.end, start);
    assert.deepEqual(plan.keys, [EQUINE_COMFORT_LOAD, (1 + EQUINE_COMFORT_LOAD) / 2, 1]);
  });

  test("lifts the resting hoof at the load's time and sets its toe at the hold", (): void => {
    const time: number = AutoMovieEngineMotionSampling.prepareMinimumJerkTime()(EQUINE_COMFORT_LOAD);
    assert.deepEqual(plan.events, [
      { label: "leftHindOff", entry: true, time },
      { label: "leftHindToe", entry: true, time: 1 },
      { label: "leftHindOn", entry: false, time },
    ]);
  });

  test("stands on all four start anchors while it loads", (): void => {
    for (const share of [0, EQUINE_COMFORT_LOAD / 2, EQUINE_COMFORT_LOAD]) {
      const pose = plan.goal(share);
      for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
        const state = pose.limbs[limb];
        assert.ok(state.kind === "placed");
        assert.deepEqual(state.anchor, start.anchors[limb]);
      }
    }
    assert.deepEqual(plan.goal(0).trunk.translation, start.trunk.translation);
  });

  test("tilts the hips about the locked hind's hip joint", (): void => {
    const hip: IAutoMovieVector3 = body.chains.rightHind[0] ?? nowhere;
    const loaded: IAutoMovieVector3 = pointEquineBodyPose(plan.goal(EQUINE_COMFORT_LOAD).trunk, hip);
    for (const share of [0.6, 1])
      assert.ok(AutoMovieEngineVector3.distance(pointEquineBodyPose(plan.goal(share).trunk, hip), loaded) <= 1e-9, `share ${share}`);
    const tilt = AutoMovieEngineQuaternion.multiply(plan.goal(1).trunk.rotation, AutoMovieEngineQuaternion.inverse(plan.goal(EQUINE_COMFORT_LOAD).trunk.rotation));
    const degrees: number = (2 * Math.acos(Math.min(1, Math.abs(tilt.w))) * 180) / Math.PI;
    assert.ok(Math.abs(degrees - EQUINE_COMFORT_REST.tilt) <= 1e-9);
  });

  test("sets the resting hoof forward on its tipped toe", (): void => {
    const rest = plan.goal(1).limbs.leftHind;
    assert.ok(rest.kind === "placed" && rest.direction !== undefined);
    const flat: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(body.chains.leftHind[4] ?? nowhere, body.chains.leftHind[3] ?? nowhere);
    const radians: number = (EQUINE_COMFORT_REST.tip * Math.PI) / 180;
    // Straight down turned behind vertical by the tip about the lateral +X axis so the toe rests on the floor.
    assert.ok(AutoMovieEngineVector3.distance(AutoMovieEngineVector3.normalize(rest.direction), { x: 0, y: -Math.cos(radians), z: -Math.sin(radians) }) <= 1e-9);
    const rise: number = body.sole("leftHind", rest.direction) - body.sole("leftHind", flat);
    assert.ok(AutoMovieEngineVector3.distance(rest.anchor, AutoMovieEngineVector3.add(start.anchors.leftHind, { x: 0, y: rise, z: EQUINE_COMFORT_REST.forward })) <= 1e-9);
    const locked = plan.goal(1).limbs.rightHind;
    assert.ok(locked.kind === "placed");
    assert.deepEqual(locked.anchor, start.anchors.rightHind);
  });
});
