import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPosture,
} from "../../../../index";
import assert from "node:assert/strict";

import { nclose } from "@automovie/config";
import { requireMotionValue } from "../requireMotionValue";
import { motionActionContext } from "../motionActionContext";

/** Shared entry posture, tool coordinates and assertions for the held-tool tests. */
export namespace HeldToolPlan {
  /** Prop-local origin for affordances centered on the fixture frame. */
  export const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  /** Keep fixture axes aligned with the parent frame. */
  export const IDENTITY: IAutoMovieRigidTransform["rotation"] =
    AutoMovieEngineQuaternion.identity();

  /** Check the action's cues in clock order. */
  export function expectEvents(
    motion: IAutoMovieMotionHumanPrepared,
    expected: readonly (readonly [string, number])[],
  ): void {
    assert.deepStrictEqual(motion.events.map((event) => event.name), expected.map(([name]) => name), "event order");
    assert.ok(sameTimes(
        motion.events.map((event) => event.time),
        expected.map(([, time]) => time),
      ), "event times");
  }

  /** The prepared motion carries the tool from entry through its declared cut. */
  export function expectGrip(
    motion: IAutoMovieMotionHumanPrepared,
    family: string,
    tool: string,
  ): void {
    assert.deepStrictEqual(motion.holds.map(({ prop, side }) => [prop, side]), [[tool, "right"]], "the held prop continues in the working hand");
    assert.ok(motion.contacts.some(
        (contact) =>
          contact.part === "rightHand" &&
          contact.kind === "grip" &&
          contact.support.kind === "prop" &&
          contact.support.subject === tool &&
          nclose(contact.start, 0, 1e-9) &&
          nclose(contact.end, 1, 1e-9),
      ), "the action takes over the incoming grip from start to end");
    assert.deepStrictEqual(motion.interrupts[family]?.[0]?.keep, ["grip"], "the self-cut retains the tool grip");
    const window: IAutoMovieMotionHumanInterruptRow.IWindow | undefined =
      motion.interrupts[family]?.[0]?.window;
    assert.ok(typeof window?.start === "number" &&
        typeof window.end === "number" &&
        nclose(window.start, 1, 1e-9) &&
        nclose(window.end, 1, 1e-9), "the cut opens at the end");
  }

  /** Compare equal-length lists of clock times in order within one nanosecond. */
  export function sameTimes(
    actual: readonly number[],
    expected: readonly number[],
  ): boolean {
    return (
      actual.length === expected.length &&
      actual.every((time: number, i: number) => nclose(time, expected[i]!, 1e-9))
    );
  }

  /** Entry posture and wrist transform for staging a prop in the right hand. */
  export interface IHeldEntry {
    /** Action entry with the right arm set for a short tool stroke. */
    posture: IAutoMovieMotionHumanPosture;
    /** World transform of the right-hand bone resolved from the entry posture. */
    wrist: IAutoMovieRigidTransform;
  }

  /** Place the wrist in front of the body with room for a short stroke. */
  export function heldEntry(body: IAutoMovieMotionHumanBody): IHeldEntry {
    const rest: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry
      .posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...rest,
      joints: {
        ...rest.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
      },
    };
    const hand: IAutoMovieResolvedBone = body.poseResolution.resolveMap(
      AutoMovieMotionHumanPosture.prepareDisplay(body)(posture),
    )[AutoMovieEngineBoneIndex.rightHand]!;
    return {
      posture,
      wrist: { position: hand.worldPosition, rotation: hand.worldRotation },
    };
  }

  /** Read a held material point through the prepared action and the displayed hand. */
  export function prepareToolPoint(
    context: IAutoMovieMotionHumanActionContext,
    motion: IAutoMovieMotionHumanPrepared,
    entryWrist: IAutoMovieRigidTransform,
    entryPoint: IAutoMovieVector3,
  ): (t: number) => IAutoMovieVector3 {
    const local: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareLocalPoint(entryWrist)(entryPoint);
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(context.body);
    const hands: ReturnType<IAutoMovieMotionHumanBody["poseResolution"]["prepareBones"]> =
      context.body.poseResolution.prepareBones(["rightHand"]);
    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] =
      motion.inputs.map(({ target }) =>
        AutoMovieMotionHumanFrame.prepareSample(context, { target }),
      );
    return (t: number): IAutoMovieVector3 => {
      const posture: IAutoMovieMotionHumanPosture = read(
        t,
        inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(t))),
        undefined,
        context.entry.posture,
      );
      const hand: IAutoMovieResolvedBone =
        hands.map(display(posture))[AutoMovieEngineBoneIndex.rightHand]!;
      return AutoMovieEngineRigidTransform.preparePoint({
        position: hand.worldPosition,
        rotation: hand.worldRotation,
      })(local);
    };
  }
}
