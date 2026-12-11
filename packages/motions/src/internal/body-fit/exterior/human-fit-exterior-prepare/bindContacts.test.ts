import assert from "node:assert/strict";
import { test } from "vitest";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";
import type { IHeld } from "./IHeld";
import { bindContacts } from "./bindContacts";
import type { IObstacle } from "./IObstacle";

const obstacle = (subject: string, part: string, index: number) => ({ subject, part, index }) as unknown as IObstacle;
const scene = [obstacle("chair", "seat", 0), obstacle("chair", "seat", 1), obstacle("chair", "back", 2)];

test("groups each declared contact once and binds its bones to every collider of the part", () => {
  const held: IHeld = requireMotionValue(bindContacts(scene, [
    { subject: "chair", part: "seat", bone: ["hips", "hips", "leftUpperLeg"] },
    { subject: "chair", part: "seat", bone: ["leftUpperLeg", "hips"] },
    { subject: "chair", part: "back", bone: "hips" },
  ]));
  assert.deepEqual(held.groups, [
    { subject: "chair", part: "seat", bones: ["hips", "leftUpperLeg"] },
    { subject: "chair", part: "back", bones: ["hips"] },
  ]);
  assert.equal(held.members.length, 5);
  assert.ok(held.members.every((member) => member.groups.length === 1));
});

test("lists every group a shared member belongs to", () => {
  const held: IHeld = requireMotionValue(bindContacts(scene, [
    { subject: "chair", part: "seat", bone: "hips" },
    { subject: "chair", part: "seat", bone: ["hips", "spine"] },
  ]));
  assert.deepEqual(held.members.find((m) => m.bone === "hips" && m.obstacle === scene[0])?.groups, [0, 1]);
});

test("keeps admitted contacts between missing parts and locates both missing colliders", (): void => {
  const bound: ReturnType<typeof bindContacts> = bindContacts(scene, [
    { subject: "table", part: "top", bone: "leftHand" },
    { subject: "chair", part: "seat", bone: "hips" },
    { subject: "table", part: "leg", bone: "rightFoot" },
  ]);
  assert.ok(!bound.success);
  assert.equal(bound.errors.length, 2);
  assert.equal(bound.errors[0]!.path, "exterior.contacts[0].part");
  assert.equal(bound.errors[0]!.reason, "Exterior contact part table.top has no collider");
  assert.equal(bound.errors[1]!.path, "exterior.contacts[2].part");
  assert.deepEqual(bound.value.groups, [{ subject: "chair", part: "seat", bones: ["hips"] }]);
  assert.equal(bound.value.members.length, 2);
});
