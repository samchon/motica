import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareHumanCollidersDistance } from "../collider-distance/prepareHumanCollidersDistance";
import { prepareHumanReferenceBodyHit } from "./prepareHumanReferenceBodyHit";

const origin = { x: 0, y: 0, z: 0 };
const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const backwards = { x: 0, y: 0, z: -1 };
const lateral = { x: 1, y: 0, z: 0 };
const rotation = { x: 0, y: 0, z: 0, w: 1 };
const rig = humanFixtureBody("m-average");
const links = ["chest", "rightLowerArm"] as const;

function close(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance = 1e-7): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < tolerance);
}

function axis(frame: IAutoMovieRigidTransform, direction: IAutoMovieVector3): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(frame.rotation, direction);
}

function ball(
  bone: string,
  radius: number,
): IAutoMovieMotionHumanColliders.ISegment {
  return {
    bone,
    offset: origin,
    rotation,
    shapes: [{
      kind: "sphere",
      id: "round",
      material: "skin",
      radius,
      transform: { position: origin, rotation },
    }],
  };
}

async function observation() {
  const body = await rig;
  const base = motionActionContext(body, {}, { subject: "actor", offset: 2 });
  const bind = body.poseResolution.resolveMap(base.entry.pose);
  const partnerBody: IAutoMovieMotionHumanBody = {
    ...body,
    colliders: {
      bones: links,
      segments: [ball("chest", 0.2), ball("rightLowerArm", 0.15)],
    },
  };
  const reads: number[] = [];
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    performer(subject) {
      if (subject !== "partner") throw new Error("missing partner");
      return {
        body: partnerBody,
        root: (time) => ({ position: { x: time - 2, y: 1, z: 0.1 }, yaw: 0 }),
        prepareBones: () => (time) => {
          reads.push(time);
          const bones: (IAutoMovieResolvedBone | undefined)[] = [];
          for (const [i, link] of links.entries()) {
            const index = AutoMovieEngineBoneIndex[link];
            const source = bind[index];
            assert(source);
            bones[index] = {
              ...source,
              worldPosition: { x: time - 2, y: 1, z: i === 0 ? 0.1 : 0.6 },
              worldRotation: rotation,
            };
          }
          return bones;
        },
      };
    },
  };
  return { context, reads };
}

test("hits the frontmost displayed sphere and honours the exact link mask", async (): Promise<void> => {
  const { context, reads } = await observation();
  const read = { entity: "partner", delay: 0.25, distance: 2 } as const;
  const unchecked = prepareHumanReferenceBodyHit(context, read);
  const chestOnly = prepareHumanReferenceBodyHit(context, { ...read, links: ["chest"] });
  const front = { from: { x: 0.25, y: 1, z: 1.2 }, direction: backwards, time: 0.5 };
  const arm: IAutoMovieRigidTransform = requireMotionValue(unchecked(front));
  const chest: IAutoMovieRigidTransform = requireMotionValue(chestOnly(front));
  close(arm.position, { x: 0.25, y: 1, z: 0.75 });
  close(chest.position, { x: 0.25, y: 1, z: 0.3 });
  close(axis(arm, up), forward);
  close(axis(chest, up), forward);
  close(axis(arm, forward), lateral);
  close(axis(chest, forward), lateral);
  const reverse: IAutoMovieRigidTransform = requireMotionValue(unchecked({
    from: { x: 0, y: 1, z: -0.5 }, direction: forward, time: 0.25,
  }));
  close(reverse.position, { x: 0, y: 1, z: -0.1 });
  close(axis(reverse, up), backwards);
  assert.deepEqual(reads, [2.25, 2.25, 2]);
});

test("places the acting chest contact on its displayed skin", async (): Promise<void> => {
  const body = await rig;
  const context = motionActionContext(body, {}, {});
  const bones = body.poseResolution.resolveMap(context.entry.pose);
  const chest = bones[AutoMovieEngineBoneIndex.chest];
  assert(chest);
  const p = chest.worldPosition;
  const pose: IAutoMovieRigidTransform = requireMotionValue(prepareHumanReferenceBodyHit(context, { links: ["chest"] })({
    from: { ...p, z: p.z + 0.5 },
    direction: backwards,
    time: 0.2,
  }));
  const distance = prepareHumanCollidersDistance(body)(bones)(pose.position).distance;
  assert(distance >= -1e-12 && distance <= 1e-5);
  assert(axis(pose, up).z > 0);
});

test("a missing body reports the requested subject after the ray is admitted", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(await rig, {}, { offset: 2 });
  const read: ReturnType<typeof prepareHumanReferenceBodyHit> =
    prepareHumanReferenceBodyHit(context, { entity: "absent" });
  const invalid: ReturnType<typeof read> = read({ from: origin, direction: origin, time: 0.5 });
  assert.equal(invalid.success, false);
  assert.equal(invalid.errors[0]!.axis, "direction");
  const result: ReturnType<typeof read> = read({ from: origin, direction: forward, time: 0.5 });
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.kind, "participant");
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 2.5);
});

test("refuses the ray direction before its length and a miss after either admission", async (): Promise<void> => {
  const { context, reads } = await observation();
  const base = { from: { x: 0, y: 1, z: 1.2 }, direction: forward, time: 0.25 };
  const invalidLength = prepareHumanReferenceBodyHit(context, {
    entity: "partner", delay: 0.25, distance: 0,
  });
  const measure = prepareHumanReferenceBodyHit(context, {
    entity: "partner", delay: 0.25,
  });
  for (const [sample, ray, kind, axis] of [
    [invalidLength, { ...base, direction: origin }, "parameter", "direction"],
    [invalidLength, base, "parameter", "distance"],
    [measure, base, "reach", "direction"],
  ] as const) {
    const hit: ReturnType<typeof sample> = sample(ray);
    assert.equal(hit.success, false);
    assert.equal(hit.value, null);
    assert.equal(hit.errors[0]?.kind, kind);
    assert.equal(hit.errors[0]?.axis, axis);
    assert.equal(hit.errors[0]?.location?.filmTime, context.offset + ray.time);
  }
  assert.deepEqual(reads, [2]);
});
