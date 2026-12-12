import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRide,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { point as seatedPoint } from "../../seated-placement/seated/point";
import { prepareRoot as seatedPrepareRoot } from "../../seated-placement/seated/prepareRoot";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import { HUMAN_MOUNT_RIDER_ARM } from "../mount-transfers/HUMAN_MOUNT_RIDER_ARM";
import { HUMAN_MOUNT_RIDER_LEAN } from "../mount-transfers/HUMAN_MOUNT_RIDER_LEAN";
import { HumanRideHands } from "./HumanRideHands";
import type { IHumanRideHandsHands } from "./IHumanRideHandsHands";

const IDENTITY: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: AutoMovieEngineQuaternion.identity(),
};

describe("HumanRideHands", () => {
  it("adds pelvic tilt about the seated bearing when forward bicycle grips exceed spine-only reach", async () => {
    const body: IAutoMovieMotionHumanBody =
      await humanFixtureBody("f-small");
    const saddleFront: IAutoMovieVector3 = {
      x: 0,
      y: 0.867909,
      z: -0.04627,
    };
    const leftGrip: IAutoMovieVector3 = { x: 0.18, y: 0.867909, z: 0.47373 };
    const rightGrip: IAutoMovieVector3 = { x: -0.18, y: 0.867909, z: 0.47373 };
    const bearing: IAutoMovieVector3 = seatedPoint(body, {
      at: saddleFront,
      yaw: 0,
      depth: 0.27,
    });
    const seatedRoot: IAutoMovieVector3 = seatedPrepareRoot(body)(bearing, {
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
    const riding: IAutoMovieMotionHumanPosture = {
      root: seatedRoot,
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "bicycle",
      frame: IDENTITY,
      points: {
        saddle: { point: saddleFront, normal: { x: 0, y: 1, z: 0 } },
        leftGrip: { point: leftGrip, normal: { x: 0, y: 1, z: 0 } },
        rightGrip: { point: rightGrip, normal: { x: 0, y: 1, z: 0 } },
      },
      shapes: [
        {
          id: "handlebar",
          material: "solid",
          kind: "capsule",
          radius: 0.0115,
          halfLength: 0.24,
          transform: {
            position: { x: 0, y: 0.867909, z: 0.47373 },
            rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
          },
        },
      ],
      affordances: [
        {
          id: "leftGrip",
          kind: "handle",
          symmetry: "round",
          extent: null,
          aperture: 0.023,
          length: 0.12,
          frame: {
            translation: leftGrip,
            rotation: AutoMovieEngineQuaternion.identity(),
            scale: { x: 1, y: 1, z: 1 },
          },
        },
        {
          id: "rightGrip",
          kind: "handle",
          symmetry: "round",
          extent: null,
          aperture: 0.023,
          length: 0.12,
          frame: {
            translation: rightGrip,
            rotation: AutoMovieEngineQuaternion.identity(),
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    };
    const params: IAutoMovieMotionHumanRide.IParams = {
      on: "bicycle",
      duration: 4,
      seat: "saddle",
      hands: { left: "leftGrip", right: "rightGrip" },
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams> =
      motionActionContext(body, params, {
        props: [prop],
        posture: riding,
      });
    const support: IAutoMovieMotionHumanPropReader = context.prop("bicycle");
    const prepared: ReturnType<typeof HumanRideHands> = HumanRideHands(
      context,
      "bicycle",
      support,
      riding,
      IDENTITY,
      0.6,
    );
    assert(prepared.success);
    const hands: IHumanRideHandsHands = prepared.value;
    const grips: ReturnType<IHumanRideHandsHands["gripsAt"]> = hands.gripsAt(
      0,
      IDENTITY,
    );

    // At taken = 0, the posture matches entry untouched.
    const atStart: IAutoMovieMotionHumanPosture = hands.posture(
      grips,
      IDENTITY,
      0,
    );
    assert.equal(atStart, riding);

    // At taken = 1, spine reaches HUMAN_MOUNT_RIDER_LEAN, pelvis tilts forward
    // about the planted seat socket, and both shoulders come within reach.
    const atHold: IAutoMovieMotionHumanPosture = hands.posture(
      grips,
      IDENTITY,
      1,
    );
    assert.equal(atHold.joints.spine?.[0], HUMAN_MOUNT_RIDER_LEAN);
    assert.ok(atHold.pitch > 0 && atHold.pitch <= 45);
    const socketAt: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3 =
      seatedPrepareSocket(body);
    assert.ok(vclose(socketAt(atHold), bearing, 1e-9));

    const resolve: ReturnType<typeof prepareResolveHumanPosture> =
      prepareResolveHumanPosture(body);
    const readBones: ReturnType<typeof preparePoseBones> = preparePoseBones(
      body,
      ["leftUpperArm", "leftLowerArm", "leftHand", "rightUpperArm"],
    );
    const upright: IAutoMovieResolvedBones = readBones(resolve(riding).pose);
    const armLen: number =
      AutoMovieEngineVector3.distance(
        upright[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition,
        upright[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition,
      ) +
      AutoMovieEngineVector3.distance(
        upright[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition,
        upright[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
      );
    const held: IAutoMovieResolvedBones = readBones(resolve(atHold).pose);
    const leftDist: number = AutoMovieEngineVector3.distance(
      held[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition,
      leftGrip,
    );
    const rightDist: number = AutoMovieEngineVector3.distance(
      held[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
      rightGrip,
    );
    assert.ok(nclose(leftDist, HUMAN_MOUNT_RIDER_ARM * armLen, 1e-4));
    assert.ok(nclose(rightDist, HUMAN_MOUNT_RIDER_ARM * armLen, 1e-4));
  });

  it("keeps zero pelvic tilt when grips are reachable by spine flexion alone", async () => {
    const body: IAutoMovieMotionHumanBody =
      await humanFixtureBody("f-small");
    const saddleFront: IAutoMovieVector3 = { x: 0, y: 0.7, z: 0 };
    const bearing: IAutoMovieVector3 = seatedPoint(body, {
      at: saddleFront,
      yaw: 0,
      depth: 0.27,
    });
    const seatedRoot: IAutoMovieVector3 = seatedPrepareRoot(body)(bearing, {
      yaw: 0,
      pitch: 0,
      roll: 0,
    });
    const riding: IAutoMovieMotionHumanPosture = {
      root: seatedRoot,
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    };
    const leftGrip: IAutoMovieVector3 = { x: 0.18, y: 1.0, z: 0.2 };
    const rightGrip: IAutoMovieVector3 = { x: -0.18, y: 1.0, z: 0.2 };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "scooter",
      frame: IDENTITY,
      points: {
        seat: { point: saddleFront, normal: { x: 0, y: 1, z: 0 } },
        leftGrip: { point: leftGrip, normal: { x: 0, y: 1, z: 0 } },
        rightGrip: { point: rightGrip, normal: { x: 0, y: 1, z: 0 } },
      },
      shapes: [
        {
          id: "bar",
          material: "solid",
          kind: "capsule",
          radius: 0.015,
          halfLength: 0.24,
          transform: {
            position: { x: 0, y: 1.0, z: 0.2 },
            rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
          },
        },
      ],
    };
    const params: IAutoMovieMotionHumanRide.IParams = {
      on: "scooter",
      duration: 4,
      seat: "seat",
      hands: { left: "leftGrip", right: "rightGrip" },
    };
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams> =
      motionActionContext(body, params, {
        props: [prop],
        posture: riding,
      });
    const support: IAutoMovieMotionHumanPropReader = context.prop("scooter");
    const prepared: ReturnType<typeof HumanRideHands> = HumanRideHands(
      context,
      "scooter",
      support,
      riding,
      IDENTITY,
      0.6,
    );
    assert(prepared.success);
    const hands: IHumanRideHandsHands = prepared.value;
    const grips: ReturnType<IHumanRideHandsHands["gripsAt"]> = hands.gripsAt(
      0,
      IDENTITY,
    );
    const atHold: IAutoMovieMotionHumanPosture = hands.posture(
      grips,
      IDENTITY,
      1,
    );
    assert.equal(atHold.pitch, 0);
    assert.ok(vclose(atHold.root, seatedRoot, 1e-12));
  });
});
