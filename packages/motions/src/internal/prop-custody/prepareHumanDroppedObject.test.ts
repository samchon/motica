import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanDroppedObject } from "./prepareHumanDroppedObject";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

/** The tolerance of a phase sum, seconds, and of a composed point, metres. */
const ROUNDING: number = 1e-9;

describe("prepareHumanDroppedObject", () => {
  let fixture: IHeldProp;
  beforeAll(async () => {
    fixture = await heldProp();
  });

  /** A drop by `side` after `hold` seconds, opening over `open`. */
  function drop(hold: number, open: number, side: "left" | "right" = "right"): ReturnType<typeof prepareHumanDroppedObject> {
    return prepareHumanDroppedObject(
      fixture.held({ prop: fixture.prop.subject, side, holdSeconds: hold, openSeconds: open }),
    );
  }

  test("releases the still grip on the one dropped cue with one launch at rest from its entry point", () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(drop(0.3, 0.45));
    assert.equal(plan.decisive, "dropped");
    const dropped: IAutoMovieMotionHumanPrepared["events"] = plan.events.filter(
      (event): boolean => event.name === "dropped",
    );
    assert.equal(dropped.length, 1);
    assert.ok(Math.abs(dropped[0]!.time - 0.3) <= ROUNDING);
    const grip = plan.contacts.find(
      (contact): boolean => contact.kind === "grip" && contact.part === "rightHand",
    )!;
    assert.equal(grip.start * plan.end, 0);
    assert.ok(Math.abs(grip.end * plan.end - 0.3) <= ROUNDING);
    assert.equal(plan.launches.length, 1);
    const [launch] = plan.launches;
    assert.equal(launch!.prop, fixture.prop.subject);
    assert.ok(Math.abs(launch!.time - 0.3) <= ROUNDING);
    assert.ok(AutoMovieEngineVector3.distance(launch!.point, fixture.origin) <= ROUNDING);
    assert.ok(AutoMovieEngineVector3.length(launch!.velocity) <= ROUNDING);
    assert.ok(Math.abs(plan.end - 0.75) <= ROUNDING);
    assert.deepEqual(plan.interrupts.any?.[0]?.window, { start: 1, end: 1 });
  });

  test("places the cue and the launch at the authored hold, whatever the opening", () => {
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(drop(0.5, 0.2));
    assert.ok(Math.abs(plan.launches[0]!.time - 0.5) <= ROUNDING);
    assert.ok(Math.abs(plan.end - 0.7) <= ROUNDING);
  });

  test("refuses a hand without custody of the prop on its affordance", () => {
    const refused: ReturnType<typeof drop> = drop(0.3, 0.45, "left");
    assert.equal(readMotionFinding(refused).kind, "affordance");
    assert.equal(refused.value?.launches.length ?? 0, 0);
  });
});

/** The average man holding a small prop in his right hand, the forearm raised before the chest. */
interface IHeldProp {
  /** The held prop, its only affordance a `base` surface at its origin. */
  prop: IAutoMovieMotionHumanProp;

  /** The prop's origin at entry, world metres. */
  origin: IAutoMovieVector3;

  /** An action's context entering with the prop in the right hand. */
  held<P extends object>(params: P): IAutoMovieMotionHumanActionContext<P>;
}

/**
 * Build the held prop: the right upper arm flexed 35 and abducted 22 degrees
 * and the elbow 75, the prop carried a few centimetres off the wrist, unturned
 * in the world at entry.
 */
async function heldProp(): Promise<IHeldProp> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const rest: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
  const posture: IAutoMovieMotionHumanPosture = {
    ...rest,
    joints: { ...rest.joints, rightUpperArm: [35, 22, 0], rightLowerArm: [75, 0, 0] },
  };
  const hand = body.poseResolution
    .prepareBones(["rightHand"])
    .map(AutoMovieMotionHumanPosture.prepareDisplay(body)(posture))[AutoMovieEngineBoneIndex.rightHand]!;
  const carried: IAutoMovieRigidTransform = {
    position: { x: 0.025, y: -0.01, z: 0.015 },
    rotation: AutoMovieEngineQuaternion.inverse(hand.worldRotation),
  };
  const origin: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareCompose({
    position: hand.worldPosition,
    rotation: hand.worldRotation,
  })(carried).position;
  const identity = AutoMovieEngineQuaternion.identity();
  const prop: IAutoMovieMotionHumanProp = {
    subject: "heldProp",
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
    points: {},
    affordances: [
      {
        id: "base",
        kind: "surface",
        extent: null,
        frame: { translation: { x: 0, y: 0, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
      },
    ],
  };
  return {
    prop,
    origin,
    held: <P extends object>(params: P): IAutoMovieMotionHumanActionContext<P> =>
      motionActionContext(body, params, {
        posture,
        seed: "household-a",
        props: [prop],
        holds: { right: prop.subject },
        carried: { right: carried },
      }),
  };
}
