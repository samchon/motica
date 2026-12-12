import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareExternalHumanFrame } from "./prepareExternalHumanFrame";
import { prepareHumanWeaponStrikeTracking } from "./prepareHumanWeaponStrikeTracking";
import { prepareHumanReferenceFace } from "./prepareHumanReferenceFace";
import { prepareHumanReferenceDistance } from "./prepareHumanReferenceDistance";
import { prepareHumanReferenceLevel } from "./prepareHumanReferenceLevel";

const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const origin = { x: 0, y: 0, z: 0 };
const yaw = AutoMovieEngineQuaternion.prepareAxisAngle(up);
const offset = 4;
const posture: IAutoMovieMotionHumanPosture = {
  root: origin,
  yaw: -90,
  pitch: 0,
  roll: 0,
  joints: {},
  limbs: {},
};
const moving = { type: "root", entity: "moving" } as const;
const end = world({ x: 2, y: 1, z: 0 }, yaw(180));
const middle = { type: "between", a: moving, b: end, share: 0.25 } as const;
const aimed = { type: "aimed", at: moving, toward: end, roll: world(origin) } as const;

function world(position: IAutoMovieVector3, rotation: IAutoMovieQuaternion = yaw(0)) {
  return { type: "world" as const, transform: { position, rotation } };
}

function axis(frame: IAutoMovieRigidTransform, vector: IAutoMovieVector3): IAutoMovieVector3 {
  return AutoMovieEngineQuaternion.rotateVector(frame.rotation, vector);
}

function equalVector(actual: IAutoMovieVector3, expected: IAutoMovieVector3, tolerance = 1e-10): void {
  assert(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z)
      <= tolerance,
  );
}

const fixture = humanFixtureBody("m-average").then(
  (body): IAutoMovieMotionHumanActionContext => ({
    ...motionActionContext(body, {}, { offset, posture }),
    prop(subject) {
      assert.equal(subject, "moving");
      const at = (film: number): IAutoMovieRigidTransform => ({
        position: { x: film - offset, y: 0, z: 0 },
        rotation: yaw(90),
      });
      return { frame: at, prop: { subject, frame: at(offset), points: {} } };
    },
  }),
);

for (const [target, kind, time] of [
  [{ type: "place", name: "lap", entity: "absent" }, "participant", 2.5],
  [{ type: "worn", prop: "absent" }, "affordance", 2.5],
  [{ type: "held", prop: "absent" }, "affordance", 2],
  [{ type: "ring", of: { type: "site", entity: "absent", site: "rim" }, share: 0.25 }, "affordance", 2.5],
] as const)
  test(`reports a missing ${target.type} subject at the required film second`, async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext((await fixture).body, {}, {
      offset: 2,
      holds: { right: "absent" },
    });
    const frame: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(context, target);
    const result: ReturnType<typeof frame.at> = frame.at(0.5);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.kind, kind);
    assert.equal(result.errors[0]!.value, "absent");
    assert.equal(result.errors[0]!.location?.filmTime, time);
  });

for (const [target, axisName, selector] of [
  [{ type: "site", site: "tail" }, "target.site", "tail"],
  [{ type: "link", link: "tail" }, "target.link", "tail"],
  [{ type: "segment", link: "tail", share: 0.5 }, "target.link", "tail"],
  [{ type: "link", entity: "moving", link: "hinge" }, "target.link", "hinge"],
  [{ type: "segment", entity: "moving", link: "hinge", share: 0.5 }, "target.link", "hinge"],
] as const)
  test(`reports an unavailable ${target.type} on ${selector} at each read`, async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = await fixture;
    const frame: ReturnType<typeof prepareExternalHumanFrame> =
      prepareExternalHumanFrame(context, target);
    for (const time of [0.5, 0.25]) {
      const result: ReturnType<typeof frame.at> = frame.at(time);
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.axis, axisName);
      assert.equal(result.errors[0]!.value, selector);
      assert.equal(result.errors[0]!.location?.filmTime, offset + time);
      assert.equal(result.errors[0]!.performer, context.subject);
    }
  });

for (const [target, axisName, selector] of [
  [{ type: "segment", link: "leftUpperLeg", share: 0.5, face: "front" }, "target.face", "front"],
  [{ type: "place", name: "aboveKnee", side: "left" }, "target.face", "front"],
  [{ type: "place", name: "behindHead", side: "left" }, "target.name", "behindHead"],
] as const)
  test(`reports absent collider geometry for ${target.type} ${selector}`, async (): Promise<void> => {
    const context: IAutoMovieMotionHumanActionContext = await fixture;
    const frame: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame({
      ...context,
      body: {
        ...context.body,
        colliders: { ...context.body.colliders, segments: [], bones: [] },
      },
    }, target);
    const result: ReturnType<typeof frame.sample> = frame.sample(0.25);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.axis, axisName);
    assert.equal(result.errors[0]!.value, selector);
    assert.equal(result.errors[0]!.location?.filmTime, offset + 0.25);
  });

test("a refused launch frame retains its named site and film time", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = await fixture;
  const result: ReturnType<typeof prepareHumanWeaponStrikeTracking> =
    prepareHumanWeaponStrikeTracking(context, {
      type: "site", entity: "moving", site: "absent",
    }, "launch", 0.5, 1);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, offset + 0.5);
});

test("a missing surface provider reports the prop at the observation second", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext((await fixture).body, {}, { offset: 2 });
  const read: ReturnType<typeof prepareHumanReferenceFace> =
    prepareHumanReferenceFace(context, { prop: "absent", site: "surface" });
  const result: ReturnType<typeof read> = read(0.5);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.value, "absent");
  assert.equal(result.errors[0]!.location?.filmTime, 2.5);
});

test("a broken performer registry cannot resolve a matching prop instead", async (): Promise<void> => {
  const failure: RangeError = new RangeError("damaged performer index");
  const read: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame({
    ...await fixture,
    performer(): never {
      throw failure;
    },
  }, moving);
  assert.throws((): ReturnType<typeof read.at> => read.at(0), (error: unknown): boolean => error === failure);
});

test("interpolates the same moving point in each authored axes choice", async (): Promise<void> => {
  const context = await fixture;
  for (const [axes, direction] of [
    ["a", { x: 1, y: 0, z: 0 }],
    ["b", { x: 0, y: 0, z: -1 }],
    ["world", forward],
    ["root", { x: -1, y: 0, z: 0 }],
  ] as const) {
    const read = prepareExternalHumanFrame(context, { ...middle, axes });
    for (const second of [1, 0, 0.5, 1]) {
      const frame: IAutoMovieRigidTransform = requireMotionValue(read.at(second));
      equalVector(frame.position, { x: 0.75 * second + 0.5, y: 0.25, z: 0 });
      equalVector(axis(frame, forward), direction);
    }
  }

  const turn = prepareExternalHumanFrame(context, {
    type: "turn",
    of: middle,
    from: world(origin),
    to: world(up),
    degrees: 90,
  });
  for (const second of [1, 0, 0.5])
    equalVector(requireMotionValue(turn.at(second)).position, {
      x: 0,
      y: 0.25,
      z: -(0.75 * second + 0.5),
    });
});

test("reads the moving aim, its rate and the distance in the same action clock", async (): Promise<void> => {
  const context = await fixture;
  const read = prepareExternalHumanFrame(context, aimed);
  const distance = prepareHumanReferenceDistance(context, { from: moving, to: end });
  const level = prepareHumanReferenceLevel(context, { target: aimed });
  const levelWorld = prepareHumanReferenceLevel(context, { target: world(origin) });
  for (const second of [1, 0, 0.5]) {
    const sample: IAutoMovieMotionFrameSample = requireMotionValue(read.sample(second));
    const length = Math.hypot(2 - second, 1);
    equalVector(sample.transform.position, { x: second, y: 0, z: 0 });
    equalVector(axis(sample.transform, up), { x: (2 - second) / length, y: 1 / length, z: 0 });
    equalVector(axis(sample.transform, forward), forward);
    equalVector(sample.velocity, { x: 1, y: 0, z: 0 }, 1e-7);
    assert(Math.abs(requireMotionValue(distance(second)) - length) <= 1e-10);
    assert.equal(requireMotionValue(level(second)), false);
    assert.equal(requireMotionValue(levelWorld(second)), true);
  }
});

test("names the invalid share, coincident aim or parallel roll at the read", async (): Promise<void> => {
  const context = await fixture;
  for (const [target, axis] of [
    [{ ...middle, share: 1.1 }, "target.share"],
    [{ ...aimed, toward: moving }, "target.toward"],
    [{ ...aimed, toward: world({ x: 3, y: 0, z: 0 }), roll: world(up, yaw(90)) }, "target.roll"],
  ] as const) {
    const frame: ReturnType<typeof prepareExternalHumanFrame> =
      prepareExternalHumanFrame(context, target);
    for (const result of [frame.at(0), frame.sample(0)]) {
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.axis, axis);
      assert.equal(result.errors[0]?.location?.filmTime, offset);
    }
  }
});
