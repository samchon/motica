import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionFrameTargetSegment,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanCollidersDistance } from "../collider-distance/prepareHumanCollidersDistance";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";

const { dot, subtract, normalize } = AutoMovieEngineVector3;
const rotate = AutoMovieEngineQuaternion.rotateVector;

function segment(
  context: IAutoMovieMotionHumanActionContext,
  target: Omit<IAutoMovieMotionFrameTargetSegment, "type">,
) {
  return requireMotionValue(prepareHumanFrameReader(context, { type: "segment", ...target })().at(0.2));
}

function interpolate(a: IAutoMovieVector3, b: IAutoMovieVector3, t: number): IAutoMovieVector3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

function close(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance = 1e-12): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= tolerance);
}

const fixture = humanFixtureBody("m-average").then((body) => {
  const stand = prepareStandPosture(body);
  const origin = stand({ x: 0, y: 0, z: 0 }, 0);
  const raised = {
    ...origin,
    joints: {
      ...origin.joints,
      leftUpperArm: [60, 30, 0] as const,
      leftLowerArm: [45, 0, 0] as const,
    },
  };
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const posed = body.poseResolution.resolveMap(display(raised));
  const distance = prepareHumanCollidersDistance(body);
  return {
    body,
    origin,
    stand,
    display,
    pose: (bone: AutoMovieHumanoidBone) => posed[AutoMovieEngineBoneIndex[bone]]!,
    distanceOn(bone: IAutoMovieResolvedBone, point: IAutoMovieVector3): number {
      const selected: (IAutoMovieResolvedBone | undefined)[] = [];
      selected[AutoMovieEngineBoneIndex[bone.bone]] = bone;
      return distance(selected)(point).distance;
    },
    context: motionActionContext(body, {}, { posture: raised }),
  };
});

test("reads the raised upper-arm axis between its two displayed joints", async (): Promise<void> => {
  const { context, pose } = await fixture;
  const upper = pose("leftUpperArm");
  const elbow = pose("leftLowerArm");
  const side = { x: 1, y: 0, z: 0 };
  const up = { x: 0, y: 1, z: 0 };
  for (const share of [1, 0, 0.4]) {
    const actual = segment(context, { link: "leftUpperArm", share });
    close(actual.position, interpolate(upper.worldPosition, elbow.worldPosition, share));
    close(rotate(actual.rotation, side), rotate(upper.worldRotation, side));
    close(rotate(actual.rotation, up), rotate(upper.worldRotation, up));
  }
});

test("projects a thigh face and a terminal tip to the selected link surface", async (): Promise<void> => {
  const { body, context, pose, distanceOn } = await fixture;
  const thigh = pose("leftUpperLeg");
  const knee = pose("leftLowerLeg");
  const front = segment(context, { link: "leftUpperLeg", share: 0.5, face: "front" });
  const middle = interpolate(thigh.worldPosition, knee.worldPosition, 0.5);
  const ahead = rotate(thigh.worldRotation, { x: 0, y: 0, z: 1 });
  const y = rotate(front.rotation, { x: 0, y: 1, z: 0 });
  const z = rotate(front.rotation, { x: 0, y: 0, z: 1 });
  const entrance = distanceOn(thigh, front.position);
  assert(entrance >= -1e-12 && entrance <= 1e-5);
  assert(dot(subtract(front.position, middle), ahead) > 0.03);
  assert(dot(y, ahead) > 0.5);
  assert(Math.abs(dot(y, z)) < 1e-9);
  assert(dot(z, subtract(knee.worldPosition, thigh.worldPosition)) > 0);

  const parents = new Set(body.skeleton.bones.map((bone) => bone.parent));
  const terminal = body.skeleton.bones.find(
    ({ bone }) => body.colliders.bones.includes(bone) && !parents.has(bone),
  );
  assert(terminal);
  const terminalPose = pose(terminal.bone);
  const tip = segment(context, { link: terminal.bone, share: 1 });
  const tipDistance = distanceOn(terminalPose, tip.position);
  assert(tipDistance >= -1e-12 && tipDistance <= 1e-5);
  assert(dot(
    subtract(tip.position, terminalPose.worldPosition),
    rotate(terminalPose.worldRotation, normalize(terminal.rest.translation)),
  ) > 0);
});

test("uses the named partner's displaced segment rather than the acting posture", async (): Promise<void> => {
  const { body, origin, stand, display } = await fixture;
  const partner = stand({ x: 1, y: 0, z: 0.5 }, -90);
  const context = motionActionContext(body, {}, {
    subject: "actor",
    posture: origin,
    partners: [{
      subject: "partner",
      body,
      plan: syntheticHumanPlan({ duration: 2, posture: partner }),
    }],
  });
  const displayed = body.poseResolution.resolveMap(display(partner));
  const elbow = displayed[AutoMovieEngineBoneIndex.rightLowerArm]!;
  const wrist = displayed[AutoMovieEngineBoneIndex.rightHand]!;
  const actual = segment(context, { entity: "partner", link: "rightLowerArm", share: 0.5 });
  close(actual.position, interpolate(elbow.worldPosition, wrist.worldPosition, 0.5), 1e-9);
});
