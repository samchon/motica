import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineEncounterCue } from "../../animals/AutoMovieArchetypeEquineEncounterCue";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { pointEquineBodyPose } from "../equine-body-placement/pointEquineBodyPose";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { EQUINE_ENCOUNTER_KICK_PITCH } from "./EQUINE_ENCOUNTER_KICK_PITCH";
import { EQUINE_ENCOUNTER_STRIKE_PITCH } from "./EQUINE_ENCOUNTER_STRIKE_PITCH";
import { EQUINE_ENCOUNTER_TUCK } from "./EQUINE_ENCOUNTER_TUCK";
import { planEquineEncounterRows } from "./planEquineEncounterRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("planEquineEncounterRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 47));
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
  const phases = { from: 0, entry: 0.5, hold: 1, exit: 0.5 };
  const mid = (a: IAutoMovieVector3 | undefined, b: IAutoMovieVector3 | undefined): IAutoMovieVector3 =>
    AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(a ?? nowhere, b ?? nowhere), 0.5);
  /** The rotation's angle, degrees. */
  const degrees = (rotation: { w: number }): number => (2 * Math.acos(Math.min(1, Math.abs(rotation.w))) * 180) / Math.PI;
  const flat = (limb: "leftFore" | "rightFore" | "leftHind" | "rightHind"): IAutoMovieVector3 =>
    AutoMovieEngineVector3.subtract(body.chains[limb][4] ?? nowhere, body.chains[limb][3] ?? nowhere);

  describe("a strike", (): void => {
    const contact = { point: AutoMovieEngineVector3.add(start.anchors.leftFore, { x: 0, y: 1.2, z: 0.6 }), normal: { x: 0, y: 0, z: -1 } };
    const cue: AutoMovieArchetypeEquineEncounterCue.IStrike = { kind: "strike", side: "left", ...contact, ...phases };
    const plan = planEquineEncounterRows(body, start, cue);
    const hips: IAutoMovieVector3 = mid(body.chains.leftHind[0], body.chains.rightHind[0]);

    test("lifts the striking fore at once and lands it at the hold", (): void => {
      assert.equal(plan.end, start);
      assert.deepEqual(plan.keys, [0.5, 1]);
      assert.deepEqual(plan.events, [
        { label: "leftForeOff", entry: true, time: 0 },
        { label: "strikeOn", entry: true, time: 1 },
      ]);
    });

    test("starts on the start stance", (): void => {
      const pose = plan.goal(0);
      assert.ok(Math.abs(Math.abs(pose.trunk.rotation.w) - 1) <= 1e-12);
      const striking = pose.limbs.leftFore;
      assert.ok(striking.kind === "placed");
      assert.ok(AutoMovieEngineVector3.distance(striking.anchor, start.anchors.leftFore) <= 1e-12);
      const tucked = pose.limbs.rightFore;
      assert.ok(tucked.kind === "folded");
      assert.equal(tucked.turns.length, 4);
      for (const turn of tucked.turns) assert.ok(Math.abs(turn) <= 1e-12);
    });

    test("rears about the hips onto the contact, the other fore tucked", (): void => {
      const pose = plan.goal(1);
      assert.ok(Math.abs(degrees(pose.trunk.rotation) - EQUINE_ENCOUNTER_STRIKE_PITCH) <= 1e-9);
      assert.ok(AutoMovieEngineVector3.distance(pointEquineBodyPose(pose.trunk, hips), hips) <= 1e-9);
      const striking = pose.limbs.leftFore;
      assert.ok(striking.kind === "placed" && striking.direction !== undefined);
      assert.ok(AutoMovieEngineVector3.distance(striking.anchor, contact.point) <= 1e-12);
      // The hoof's sole presses against the surface: the terminal bar points into it.
      assert.ok(AutoMovieEngineVector3.distance(striking.direction, { x: 0, y: 0, z: AutoMovieEngineVector3.length(flat("leftFore")) }) <= 1e-12);
      const tucked = pose.limbs.rightFore;
      assert.ok(tucked.kind === "folded");
      assert.deepEqual(tucked.turns, [...EQUINE_ENCOUNTER_TUCK]);
      for (const limb of ["leftHind", "rightHind"] satisfies ("leftHind" | "rightHind")[]) {
        const planted = pose.limbs[limb];
        assert.ok(planted.kind === "placed");
        assert.deepEqual(planted.anchor, start.anchors[limb]);
      }
    });
  });

  describe("a kick", (): void => {
    const left = { point: AutoMovieEngineVector3.add(start.anchors.leftHind, { x: 0, y: 0.8, z: -0.7 }), normal: { x: 0, y: 0, z: 1 } };
    const right = { point: AutoMovieEngineVector3.add(start.anchors.rightHind, { x: 0, y: 0.8, z: -0.7 }), normal: { x: 0, y: 0, z: 1 } };
    const cue: AutoMovieArchetypeEquineEncounterCue.IKick = { kind: "kick", hooves: { left, right }, ...phases };
    const plan = planEquineEncounterRows(body, start, cue);
    const shoulders: IAutoMovieVector3 = mid(body.chains.leftFore[0], body.chains.rightFore[0]);

    test("lifts both hinds at once and lands them at the hold", (): void => {
      assert.deepEqual(plan.events, [
        { label: "leftHindOff", entry: true, time: 0 },
        { label: "rightHindOff", entry: true, time: 0 },
        { label: "kickOn", entry: true, time: 1 },
      ]);
    });

    test("pitches the haunches up about the shoulders onto both contacts, the fores planted", (): void => {
      const pose = plan.goal(1);
      assert.ok(Math.abs(degrees(pose.trunk.rotation) - EQUINE_ENCOUNTER_KICK_PITCH) <= 1e-9);
      assert.ok(AutoMovieEngineVector3.distance(pointEquineBodyPose(pose.trunk, shoulders), shoulders) <= 1e-9);
      const [leftHind, rightHind] = [pose.limbs.leftHind, pose.limbs.rightHind];
      assert.ok(leftHind.kind === "placed" && rightHind.kind === "placed");
      assert.ok(AutoMovieEngineVector3.distance(leftHind.anchor, left.point) <= 1e-12);
      assert.ok(AutoMovieEngineVector3.distance(rightHind.anchor, right.point) <= 1e-12);
      for (const limb of ["leftFore", "rightFore"] satisfies ("leftFore" | "rightFore")[]) {
        const planted = pose.limbs[limb];
        assert.ok(planted.kind === "placed");
        assert.deepEqual(planted.anchor, start.anchors[limb]);
      }
    });

    test("clamps shares outside the row", (): void => {
      assert.deepEqual(plan.goal(2).trunk, plan.goal(1).trunk);
      assert.deepEqual(plan.goal(-1).trunk, plan.goal(0).trunk);
    });
  });
});
