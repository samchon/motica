import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanSeatedTransitions } from "../../everyday/AutoMovieMotionHumanSeatedTransitions";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { mimedHandToFacePhone } from "./mimedHandToFacePhone";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("brings the free hand to the ear on the native phone clock while seated", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entering = motionActionContext(body, {
    seat: {
      at: {
        x: 0,
        y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    },
  });
  const sit: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanSeatedTransitions.sit(entering));
  assert.ok(sit.ends?.kind === "seated");
  const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, sit)(
    sit.end - 1e-6,
    [],
    undefined,
    entering.entry.posture,
  );
  const context = motionActionContext<IAutoMovieMotionHumanHandToFace.IParams>(
    body,
    { kind: "phone" },
    { posture, base: sit.ends, supports: sit.contacts.filter(({ end }) => end === 1) },
  );
  const phone: IAutoMovieMotionHumanPrepared = requireMotionValue(mimedHandToFacePhone(context));
  const ear: number = time(phone, "atEar");
  const taskEnd: number = time(phone, "taskEnd");
  const relax: number = time(phone, "relax");
  assert.equal(phone.family, "handToFace");
  assert.equal(phone.decisive, "atEar");
  assert.equal(ear, time(phone, "ready"));
  assert.equal(taskEnd, time(phone, "strokeEnd"));
  assert.ok(Math.abs(taskEnd - ear - 0.4) < 1e-9);
  assert.ok(Math.abs(relax - taskEnd - 3) < 1e-9);
  assert.ok(Math.abs(phone.end - relax - ear) < 1e-9);
  assert.ok(Math.abs(ear - 1) > 1e-3);
  assert.equal(phone.interrupts.stand?.[0]?.window.start, "relax");
  assert.deepEqual(phone.holds, []);
  for (const part of ["seat", "leftFoot", "rightFoot"])
    assert.ok(phone.contacts.some((contact) => contact.part === part && contact.start === 0 && contact.end === 1));

  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, phone);
  const display = motionActionContext.prepareDisplay(body);
  const bones = (t: number): IAutoMovieResolvedBones =>
    display(read(t, [], undefined, context.entry.posture)).bones;
  const entry: IAutoMovieResolvedBones = bones(0);
  const arrived: IAutoMovieResolvedBones = bones(ear);
  const held: IAutoMovieResolvedBones = bones((taskEnd + relax) / 2);
  const returned: IAutoMovieResolvedBones = bones(phone.end);
  const region = body.surfaces.regions.earRight;
  const earBone = arrived[AutoMovieEngineBoneIndex[region.bone]]!;
  const earPoint: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    earBone.worldPosition,
    AutoMovieEngineQuaternion.rotateVector(earBone.worldRotation, region.point),
  );
  const wrist = (sample: IAutoMovieResolvedBones): IAutoMovieVector3 =>
    sample[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  const distance = AutoMovieEngineVector3.distance;
  assert.ok(distance(wrist(arrived), earPoint) < body.measure.hand);
  assert.ok(distance(wrist(entry), earPoint) > 2 * body.measure.hand);
  assert.ok(distance(wrist(held), wrist(arrived)) < 1e-6);
  assert.ok(distance(wrist(returned), wrist(entry)) < 1e-6);
});

test("keeps a left-handed phone overlay on its acting arm and hand", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context = motionActionContext<IAutoMovieMotionHumanHandToFace.IParams>(
    body,
    { kind: { type: "named", name: "phone" }, hand: "left", hold: 1.5 },
  );
  const still = { x: 0, y: 0, z: 0 };
  const carrier: IAutoMovieMotionHumanActionContext.ICarrier = {
    name: "walk",
    posture: (t) => ({
      ...context.entry.posture,
      root: { ...context.entry.posture.root, x: t },
    }),
    frame: (t) => ({
      transform: { position: { x: t, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      velocity: { x: 1, y: 0, z: 0 },
      angularVelocity: still,
      acceleration: still,
    }),
  };
  const phone: IAutoMovieMotionHumanPrepared = requireMotionValue(mimedHandToFacePhone({ ...context, carrier }));
  assert.equal(phone.overlay, true);
  const posture = phone.tracks.find((track) => track.type === "posture");
  assert.equal(posture?.over, true);
  assert.deepEqual(posture?.channels, ["leftArm", "leftHand"]);
  assert.deepEqual(posture?.driven, ["leftArm", "leftHand"]);
  assert.ok(Math.abs(time(phone, "relax") - time(phone, "taskEnd") - 1.5) < 1e-9);
  assert.deepEqual(phone.holds, []);
});

test("refuses another task, a real prop and a hand occupied at entry", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const makeContext = (params: IAutoMovieMotionHumanHandToFace.IParams) =>
    motionActionContext(body, params);
  const occupied = motionActionContext<IAutoMovieMotionHumanHandToFace.IParams>(
    body,
    { kind: "phone" },
    { holds: { right: "bag" } },
  );
  for (const [context, axis] of [
    [makeContext({ kind: "drink" }), "kind"],
    [makeContext({ kind: "phone", prop: "phone" }), "prop"],
    [occupied, "hand"],
  ] as const) {
    const refused = mimedHandToFacePhone(context);
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.axis, axis);
  }
});

function time(prepared: IAutoMovieMotionHumanPrepared, name: string): number {
  const event = prepared.events.find((candidate) => candidate.name === name);
  assert.ok(event, name);
  return event.time;
}
