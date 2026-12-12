import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareReferenceBodyColliders } from "./prepareReferenceBodyColliders";

function expected(
  body: IAutoMovieMotionHumanBody,
  posture: IAutoMovieMotionHumanPosture,
  without: readonly AutoMovieHumanoidBone[] = [],
): IAutoMovieCurlChainUntilContact.ICollider[] {
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const bones = body.poseResolution.resolveMap(display(posture));
  const excluded = new Set<string>(without);
  const indices = new Map<string, number>();
  for (const name of body.colliders.bones) indices.set(name, AutoMovieEngineBoneIndex[name]);
  return body.colliders.segments.flatMap(({ bone, offset, rotation, shapes }) => {
    if (excluded.has(bone)) return [];
    const index = indices.get(bone);
    assert(index !== undefined);
    const resolved = bones[index];
    assert(resolved);
    const frame = AutoMovieEngineRigidTransform.prepareCompose({
      position: resolved.worldPosition,
      rotation: resolved.worldRotation,
    })({ position: offset, rotation });
    return shapes.map((shape) => ({ shape, frame }));
  });
}

function same(
  shown: readonly IAutoMovieCurlChainUntilContact.ICollider[],
  oracle: readonly IAutoMovieCurlChainUntilContact.ICollider[],
): void {
  assert.equal(shown.length, oracle.length);
  shown.forEach((part, index) => {
    const reference = oracle[index]!;
    assert.equal(part.shape, reference.shape);
    const a = part.frame.position;
    const b = reference.frame.position;
    assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-12);
    const u = part.frame.rotation;
    const v = reference.frame.rotation;
    assert(Math.abs(Math.abs(u.x * v.x + u.y * v.y + u.z * v.z + u.w * v.w) - 1) < 1e-12);
  });
}

const standing = humanFixtureBody("m-average").then((body) => ({
  body,
  rest: prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0),
}));

test("uses the authored pose and local segment transform, omitting only requested bones", async (): Promise<void> => {
  const { body, rest } = await standing;
  const arm = body.colliders.segments.find((part) => part.bone === "rightUpperArm");
  assert(arm);
  const translated: IAutoMovieMotionHumanBody = {
    ...body,
    colliders: {
      ...body.colliders,
      segments: body.colliders.segments.map((part) => part === arm ? {
        ...part,
        offset: { x: 0.04, y: -0.015, z: 0.06 },
        rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      } : part),
    },
  };
  const context = motionActionContext(translated, {}, { posture: rest });
  const raised = {
    ...rest,
    joints: { ...rest.joints, rightUpperArm: [70, 20, 0] as const },
  };
  const without = ["rightHand", "rightLowerArm"] as const;
  const seen: number[] = [];
  const before = (second: number): IAutoMovieMotionHumanPosture => {
    seen.push(second);
    return raised;
  };
  const all = prepareReferenceBodyColliders(context, { before });
  const selected = prepareReferenceBodyColliders(context, { before, without });

  assert.deepEqual(seen, []);
  const given: IAutoMovieCurlChainUntilContact.ICollider[] = requireMotionValue(all(0.5));
  const filtered: IAutoMovieCurlChainUntilContact.ICollider[] = requireMotionValue(selected(1));
  same(given, expected(translated, raised));
  same(filtered, expected(translated, raised, without));
  assert(filtered.length < given.length);
  assert.deepEqual(seen, [0.5, 1]);
});

test("missing partner geometry is unavailable at each delayed observation", async (): Promise<void> => {
  const { body }: Awaited<typeof standing> = await standing;
  const read: ReturnType<typeof prepareReferenceBodyColliders> = prepareReferenceBodyColliders(
    motionActionContext(body, {}, { offset: 2 }),
    { entity: "absent", delay: 0.25 },
  );
  for (const second of [1, 0.5]) {
    const result: ReturnType<typeof read> = read(second);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.kind, "participant");
    assert.equal(result.errors[0]!.value, "absent");
    assert.equal(result.errors[0]!.location?.filmTime, 2 + second - 0.25);
  }
});

test("reads the partner's collider frames at the delayed film second", async (): Promise<void> => {
  const { body, rest } = await standing;
  const walking = (film: number): IAutoMovieMotionHumanPosture => ({
    ...rest,
    root: { ...rest.root, x: rest.root.x + 1 + 0.8 * film },
  });
  const context = motionActionContext(body, {}, {
    posture: rest,
    offset: 0.4,
    partners: [{
      subject: "partner",
      body,
      plan: { ...syntheticHumanPlan({ duration: 3 }), posture: walking },
    }],
  });
  const read = prepareReferenceBodyColliders(context, { entity: "partner", delay: 0.2 });
  same(requireMotionValue(read(1)), expected(body, walking(1.2)));
  same(requireMotionValue(read(0.25)), expected(body, walking(0.45)));
});
