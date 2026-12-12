import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";

import { prepareWornGraspKey } from "./prepareWornGraspKey";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IKeyProps } from "./prepare-worn-grasp-key/IKeyProps";

const ROTATION: IAutoMovieRigidTransform["rotation"] = { x: 0, y: 0, z: 0, w: 1 };
const WORLD: IAutoMovieRigidTransform = {
  position: { x: 0.3, y: 1.2, z: 0.35 },
  rotation: ROTATION,
};
const WRIST: IAutoMovieMotionHumanHand.IWrist = {
  point: { x: 0.2, y: 1.25, z: 0.33 },
  rotation: ROTATION,
};
const WEAR: IAutoMovieAffordance = {
  id: "wear",
  kind: "socket",
  extent: null,
  frame: {
    translation: { x: 0.01, y: 0.02, z: -0.01 },
    rotation: ROTATION,
    scale: { x: 1, y: 1, z: 1 },
  },
};

test("places the held object's wear socket on the body region", async () => {
  const props: IKeyProps = await fixture(true);
  const key: IAutoMovieMotionHumanGrasp.IKey = requireMotionValue(prepareWornGraspKey(props))(WRIST);
  const originalSocket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    WORLD.position,
    WEAR.frame.translation,
  );
  const wristSocket: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    originalSocket,
    WRIST.point,
  );
  const wornSocket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    key.wrist.point,
    AutoMovieEngineQuaternion.rotateVector(key.wrist.rotation, wristSocket),
  );
  const site: IAutoMovieVector3 = prepareHumanTrunkRegion({
    body: props.context.body, region: props.at,
  })(props.context.entry.posture).point;
  assert.ok(AutoMovieEngineVector3.distance(wornSocket, site) < 1e-10);
});

test("refuses a held prop that does not declare a wear socket", async () => {
  const props: IKeyProps = await fixture(false);
  const result: ReturnType<typeof prepareWornGraspKey> = prepareWornGraspKey(props);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const [error]: typeof result.errors = result.errors;
  assert.ok(error !== undefined);
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "prop");
  assert.equal(error.value, "badge");
});

async function fixture(
  withSocket: boolean,
): Promise<Parameters<typeof prepareWornGraspKey>[0]> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const badge: IAutoMovieMotionHumanProp = {
    subject: "badge",
    frame: WORLD,
    points: {},
    affordances: withSocket ? [WEAR] : [],
  };
  const context: ReturnType<typeof motionActionContext> = motionActionContext(body, {}, { props: [badge] });
  const region: IKeyProps["at"] = "chestLeft";
  return {
    context,
    held: context.prop(badge.subject),
    world: WORLD,
    at: region,
    side: "right",
  };
}
