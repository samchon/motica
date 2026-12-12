import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieClampPose,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanPerformance,
} from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { standingPerformanceState } from "../test/motions/standingPerformanceState";
import { preparedMotion } from "../test/motions/preparedMotion";
import { prepareFindSettledHumanSegment } from "../action-placement/prepareFindSettledHumanSegment";
import { composeHumanSegment } from "../part-composition/composeHumanSegment";
import { prepareProjectedHumanFrame } from "./prepareProjectedHumanFrame";
import { prepareReadSettledHumanPose } from "./prepareReadSettledHumanPose";

const SIX: readonly AutoMovieHumanoidBone[] = [
  "hips", "head", "leftHand", "rightHand", "leftFoot", "rightFoot",
];

test("binds moving ancestors and support frames without reading unused fingers", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const clamped: AutoMovieHumanoidBone[] = [];
  const original: IAutoMovieClampPose.IPrepared = body.projection;
  const joints: IAutoMovieClampPose.IJoints = Object.assign(
    (joint: IAutoMovieJointPose): IAutoMovieJointPose => {
      clamped.push(joint.bone);
      return original.joints(joint);
    },
    {
      values(
        bone: AutoMovieHumanoidBone,
        flexion: number | null,
        abduction: number | null,
        twist: number | null,
      ): IAutoMovieJointPose {
        clamped.push(bone);
        return original.joints.values(bone, flexion, abduction, twist);
      },
    },
  );
  const performance = walk({
    ...body,
    projection: Object.assign(
      (pose: IAutoMoviePose): IAutoMoviePose => original(pose),
      { joints, values: original.values },
    ),
  });
  const prepared = performance.preparePerformer("walker");
  const one = prepared.prepareBones(["head"]);
  const six = prepared.prepareBones(SIX);
  const all = prepared.prepareBones();
  const display = performance.frame({ people: [{ subject: "walker", bones: SIX, contacts: true }] });
  const complete = performance.frame({
    people: [{ subject: "walker", pose: true, bones: SIX, contacts: true }],
  });
  assert.ok(display.success && display.value !== null);
  assert.ok(complete.success && complete.value !== null);
  const times = [
    performance.end / 2,
    0,
    performance.end + 0.5,
    performance.end / 5,
    performance.end,
    performance.end / 2,
  ];
  for (const time of times) {
    const expected = all(time);
    assert.deepEqual(one(time), select(expected, ["head"]));
    assert.deepEqual(six(time), select(expected, SIX));
    const projected: IAutoMovieMotionHumanPerformance.IDisplayedFrame =
      display.value(time).people[0]!;
    const full: IAutoMovieMotionHumanPerformance.IDisplayedFrame =
      complete.value(time).people[0]!;
    assert.deepEqual(projected.bones, full.bones);
    assert.deepEqual(projected.contacts, full.contacts);
  }
  clamped.length = 0;
  one(performance.end / 3);
  assert.ok(!clamped.includes("leftThumbProximal"));
  clamped.length = 0;
  all(performance.end / 3);
  assert.ok(clamped.includes("leftThumbProximal"));
});

test("samples the requested tracks and their ancestors from prepared keys", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const read = prepareProjectedHumanFrame(
    body,
    preparedMotion.of([
      {
        type: "root",
        start: 0,
        end: 1,
        position: {
          times: [0, 1],
          width: 3,
          degree: 1,
          coefficients: [2, 4, 0, 0, -3, 0],
        },
        rotation: {
          times: [0, 1],
          width: 4,
          degree: 0,
          coefficients: [0, 0, 0],
          origins: [0, 0, 0, 1],
        },
      },
      jointTrack("neck", [2, 4, 0, 0, 0, 0]),
      jointTrack("head", [4, 8, 0, 0, 0, 0]),
      jointTrack("leftLowerArm", [20, 8, 0, 0, 0, 0]),
    ]),
    ["head", "head"],
  );
  assert.ok(read);
  for (const t of [0.75, 0, 0.875, 0.25, 0.75]) {
    const pose: IAutoMoviePose = read(t);
    assert.equal(pose.skeleton, body.skeleton.id);
    assert.deepEqual(pose.root, {
      translation: { x: 2 + 4 * t, y: 0, z: -3 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    });
    assert.ok(!pose.joints.some(({ bone }) => bone === "leftLowerArm"));
    for (const [bone, degrees] of [["neck", 2 + 4 * t], ["head", 4 + 8 * t]] as const) {
      const joints = pose.joints.filter((joint) => joint.bone === bone);
      assert.deepEqual(joints, [{ bone, flexion: degrees, abduction: 0, twist: 0 }]);
    }
  }
});

test("declines projection for a full demand or a live track dependency", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  assert.equal(
    prepareProjectedHumanFrame(body, preparedMotion.of([]), body.topology.reachableBones),
    undefined,
  );
  const dependent = { ...jointTrack("head", [4, 0, 0, 0, 0, 0]), source: 0 };
  const motion = {
    ...preparedMotion.of([dependent]),
    inputs: [{ name: "guide", target: { type: "root", entity: "partner" } }] as const,
  };
  assert.equal(
    prepareProjectedHumanFrame(body, motion, ["head"]),
    undefined,
  );
});

function jointTrack(
  bone: AutoMovieHumanoidBone,
  coefficients: readonly number[],
): IAutoMovieMotionHumanPreparedJoint {
  return {
    type: "joint",
    bone,
    start: 0,
    end: 1,
    blend: "replace",
    angles: { times: [0, 1], width: 3, degree: 1, coefficients },
  };
}

test("reuses the held walking base under living idle and isolates returned values", async () => {
  const performance = walk(await humanFixtureBody("m-average"));
  const segment: IAutoMovieMotionHumanSegment = performance.segments("walker")[0]!;
  const original = segment.composed.read;
  let calls: number = 0;
  segment.composed.read = (...args) => {
    ++calls;
    return original(...args);
  };
  const pose = performance.pose("walker");
  const late: number = performance.end + 0.25;
  const first = pose(late);
  const expected = structuredClone(first);
  first.root!.translation.x += 5;
  first.root!.rotation.w = 0;
  first.joints[0]!.flexion = 179;
  assert.notDeepEqual(pose(late + 0.5), expected);
  assert.deepEqual(pose(late), expected);
  assert.equal(calls, 1);

  const prepared = performance.preparePerformer("walker");
  const bones = prepared.prepareBones(SIX);
  const full = prepared.prepareBones();
  const head: number = AutoMovieEngineBoneIndex.head;
  const keys: readonly string[] = [
    "bone", "localRotation", "worldRotation", "worldPosition",
  ];
  const expectedBones = bones(late);
  const atRest: IAutoMovieResolvedBones = full(performance.end);
  const swayed: IAutoMovieResolvedBones = full(performance.end + 2);
  const movingSideways: number = Math.abs(swayed[head]!.worldPosition.x - atRest[head]!.worldPosition.x);
  assert.ok(0 < movingSideways && movingSideways < 0.01, `the held head sways ${movingSideways} m sideways`);
  for (const foot of ["leftFoot", "rightFoot"] as const)
    assert.deepEqual(swayed[AutoMovieEngineBoneIndex[foot]], atRest[AutoMovieEngineBoneIndex[foot]]);
  for (const read of [bones, full]) {
    const endpoint = read(performance.end);
    assert.deepEqual(Object.keys(endpoint[head]!), keys);
    const firstBones = read(late);
    assert.notDeepEqual(firstBones[head], endpoint[head]);
    assert.deepEqual(Object.keys(firstBones[head]!), keys);
    const unchanged: IAutoMovieResolvedBones = structuredClone(firstBones);
    firstBones[head]!.localRotation.x += 5;
    firstBones[head]!.worldPosition.x += 5;
    firstBones[head]!.worldRotation.w = 0;
    const repeated: IAutoMovieResolvedBones = read(late);
    assert.deepEqual(repeated, unchanged);
    assert.deepEqual(Object.keys(repeated[head]!), keys);
  }
  const finger: number = AutoMovieEngineBoneIndex.leftThumbProximal;
  assert.equal(bones(late)[finger], undefined);
  assert.ok(full(late)[finger]);

  segment.composed.read = (...args) => {
    const value = original(...args);
    const { root } = value.posture;
    return { ...value, posture: { ...value.posture, root: { ...root, x: root.x + 1 } } };
  };
  assert.equal(pose(late).root!.translation.x, expected.root!.translation.x + 1);
  assert.equal(
    bones(late)[AutoMovieEngineBoneIndex.head]!.worldPosition.x,
    expectedBones[AutoMovieEngineBoneIndex.head]!.worldPosition.x + 1,
  );
});

test("retains both exact held seconds before the next action", async () => {
  const { state } = await standingPerformanceState();
  const source: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
  const template: IAutoMovieMotionHumanSegment = source.segments[0]!;
  const reads: number[] = [];
  const first: IAutoMovieMotionHumanSegment = {
    ...template,
    offset: 1,
    entryTime: 1,
    end: 3,
    motion: {
      ...preparedMotion.of([{
        type: "posture",
        name: "still",
        slot: 0,
        over: false,
        start: 0,
        end: 2,
        channels: ["root"],
        driven: ["root"],
        read(t) {
          reads.push(t);
          return {
            ...source.initial,
            root: {
              ...source.initial.root,
              x: 0.5 <= t && t < 1.5 ? 0.5 : t,
            },
          };
        },
        still: { start: 0.5, end: 1.5 },
      }]),
      end: 2,
    },
  };
  const second: IAutoMovieMotionHumanSegment = {
    ...template,
    index: 1,
    entry: 1,
    offset: 4,
    entryTime: 4,
    end: 6,
  };
  const person: IAutoMovieMotionHumanSegment.IPerson = {
    ...source,
    segments: [first, second],
    entered: prepareFindSettledHumanSegment([first, second]),
  };
  first.composed = composeHumanSegment(person, first);
  second.composed = composeHumanSegment(person, second);
  reads.length = 0;
  const pose = prepareReadSettledHumanPose(person);
  assert.deepEqual(reads, [0.5, 2]);
  const x = (t: number): number => pose(t).root!.translation.x;
  assert.deepEqual([1.6, 3.1, 2.4, 3.9].map(x), [0.5, 2, 0.5, 2]);
  assert.deepEqual(reads, [0.5, 2]);
  assert.equal(x(4), 0);
  assert.equal(x(3.2), 2);
  assert.deepEqual(reads, [0.5, 2]);
});

function walk(body: IAutoMovieMotionHumanBody): AutoMovieMotionHumanPerformance {
  return new AutoMovieMotionHumanPerformance({
    seed: "307",
    performers: [{
      subject: "walker",
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    }],
    composition: AutoMovieMotionHumanChain.subject("walker").play({
      name: "walk",
      template: AutoMovieMotionHumanGait.walk,
      params: { to: { x: 0, y: 0, z: 1.25 } },
    }).node,
  });
}

function select(bones: IAutoMovieResolvedBones, asked: readonly AutoMovieHumanoidBone[]): IAutoMovieResolvedBones {
  const out: (IAutoMovieResolvedBone | undefined)[] = [];
  for (const bone of asked) {
    const slot: number = AutoMovieEngineBoneIndex[bone];
    out[slot] = bones[slot];
  }
  return out;
}
