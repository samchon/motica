import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { humanFixtureBody } from "./humanFixtureBody";
import { motionActionContext } from "./motionActionContext";

/**
 * A performer holding a tool in each hand, both hands before the chest —
 * shoulders little spread and the elbows well bent, as handwork is done — so
 * each tool's tip lies within the other arm's reach: each tool's frame and
 * its `tip` sit 25 mm out of the palm of the hand that holds it, and
 * `surface` is a level world frame at the right tool's tip, so a trace that
 * starts there is within reach.
 * @returns The context for any parameters, the surface frame, and the
 * reader of whether a plan keeps a hand's grip on a tool over the whole act.
 */
export async function heldToolContext(): Promise<heldToolContext.IFixture> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const rest: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
  const posture: IAutoMovieMotionHumanPosture = {
    ...rest,
    joints: {
      ...rest.joints,
      leftUpperArm: [30, 8, 0],
      leftLowerArm: [85, 0, 0],
      rightUpperArm: [30, 8, 0],
      rightLowerArm: [85, 0, 0],
    },
  };
  const bones = body.poseResolution
    .prepareBones(["leftHand", "rightHand"])
    .map(AutoMovieMotionHumanPosture.prepareDisplay(body)(posture));
  const carried: IAutoMovieRigidTransform = {
    position: { x: 0, y: -0.025, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
  };
  function tool(subject: string, side: AutoMovieHumanSide): IAutoMovieMotionHumanProp {
    const wrist: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
    return {
      subject,
      frame: AutoMovieEngineRigidTransform.prepareCompose({
        position: wrist.worldPosition,
        rotation: wrist.worldRotation,
      })(carried),
      points: {},
      affordances: [{ id: "tip", kind: "socket", frame: AutoMovieEngineTransform.identity(), extent: null }],
    };
  }
  const right: IAutoMovieMotionHumanProp = tool("tool", "right");
  const left: IAutoMovieMotionHumanProp = tool("resting", "left");
  return {
    context: <P extends object>(params: P): IAutoMovieMotionHumanActionContext<P> =>
      motionActionContext(body, params, {
        posture,
        props: [right, left],
        holds: { right: right.subject, left: left.subject },
        carried: { right: carried, left: carried },
      }),
    surface: { type: "world", transform: right.frame },
    grips: (plan: IAutoMovieMotionHumanPrepared, subject: string, side: AutoMovieHumanSide): boolean =>
      plan.contacts.some(
        ({ part, kind, support, start, end }) =>
          part === `${side}Hand` &&
          kind === "grip" &&
          support.kind === "prop" &&
          support.subject === subject &&
          start === 0 &&
          end === 1,
      ),
  };
}
export namespace heldToolContext {
  /** The held-tool fixture. */
  export interface IFixture {
    /** The context with the given parameters. */
    context: <P extends object>(params: P) => IAutoMovieMotionHumanActionContext<P>;

    /** A level world frame at the right tool's tip. */
    surface: IAutoMovieMotionFrameTargetWorld;

    /** Whether a plan keeps a hand's grip on a tool from its start to its end. */
    grips: (plan: IAutoMovieMotionHumanPrepared, subject: string, side: AutoMovieHumanSide) => boolean;
  }
}
