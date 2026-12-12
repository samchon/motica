import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWalkPoleFramePlant } from "../pole-vault/IWalkPoleFramePlant";
import type { IWalkPoleFramePole } from "../pole-vault/IWalkPoleFramePole";
import { walkPoleFramePlant } from "../pole-vault/walkPoleFramePlant";
import { humanFrameTurn } from "../reference-frames/humanFrameTurn";
import { prepareResolveHumanTrunk } from "../trunk-pose/prepareResolveHumanTrunk";
import type { IWalkPoleCarriageHold } from "./IWalkPoleCarriageHold";
import { PREPARE_WALK_POLE_CARRIAGE_RIGHT as RIGHT } from "./PREPARE_WALK_POLE_CARRIAGE_RIGHT";
import { WALK_POLE_CARRIAGE_CARRY } from "./WALK_POLE_CARRIAGE_CARRY";
import { prepareWalkPoleCarriageCutAt as cutAt } from "./prepareWalkPoleCarriageCutAt";
import { prepareWalkPoleCarriageLine as prepareLine } from "./prepareWalkPoleCarriageLine";
import { prepareWalkPoleCarriageLocal as prepareLocal } from "./prepareWalkPoleCarriageLocal";
import { walkPoleCarriageDegrees as degrees } from "./walkPoleCarriageDegrees";
import { walkPoleCarriageRadians as radians } from "./walkPoleCarriageRadians";
import { walkPoleFrame } from "./walkPoleFrame";
import { walkPoleFrameNeutral } from "./walkPoleFrameNeutral";

/**
 * The props carried long as the action enters.
 * @param context The action's context.
 * @param events The walk's events, in seconds from its start.
 * @param duration The walk's seconds.
 * @returns The carried props; none when no hand holds a prop whose end would
 * reach the floor hanging.
 */
export function prepareWalkPoleCarriage(
  context: Pick<
    IAutoMovieMotionHumanActionContext,
    "body" | "entry" | "prop" | "cut"
  >,
  events: readonly IAutoMovieMotionEvent[],
  duration: number,
): IAutoMovieResult<IWalkPoleCarriageHold[], IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const out: IWalkPoleCarriageHold[] = [];
  const { left, right }: IAutoMovieMotionHumanActionContext["entry"]["holds"] =
    context.entry.holds;
  for (const prop of [right, left === right ? undefined : left]) {
    if (prop === undefined) continue;
    const plant: IAutoMovieMotionHumanActionContext.ICut["plant"] =
      context.cut?.plant?.prop === prop ? context.cut.plant : undefined;
    const read: ReturnType<typeof walkPoleFrame> = walkPoleFrame(
      context,
      prop,
      plant?.end ?? "tip",
    );
    warnings.push(...(read.warnings ?? []));
    if (!read.success) {
      errors.push(...read.errors);
      continue;
    }
    const pole: IWalkPoleFramePole | undefined = read.value;
    if (pole === undefined) continue;
    const carrying: AutoMovieHumanSide = pole.hands[0]!.side;
    const ofLeft: boolean = carrying === "left";
    const wrist: "leftHand" | "rightHand" = ofLeft ? "leftHand" : "rightHand";
    // The carrying hand's height above the floor hanging at rest, where
    // the walk's swing carries it.
    const hanging: number =
      context.body.rest[AutoMovieEngineBoneIndex[wrist]]!.y -
      context.body.rest[
        ofLeft
          ? AutoMovieEngineBoneIndex.leftFoot
          : AutoMovieEngineBoneIndex.rightFoot
      ]!.y +
      context.body.measure.ankleHeight;
    if (pole.length <= hanging) continue;

    // The carrying arm at the hip: the upper arm hanging, the elbow a
    // right angle so the forearm points ahead; the shoulders on the
    // entry's trunk.
    const heading: IAutoMovieQuaternion = humanFrameTurn(
      context.entry.posture.yaw,
    );
    const root: IAutoMovieVector3 = context.entry.posture.root;
    const local: (point: IAutoMovieVector3) => IAutoMovieVector3 = prepareLocal(
      heading,
      root,
    );
    const bones: IAutoMovieResolvedBones = prepareResolveHumanTrunk(
      context.body,
      ["leftUpperArm", "rightUpperArm", wrist],
    )(context.entry.posture, {
      ...context.entry.posture.joints,
      ...(ofLeft
        ? {
            leftUpperArm: [0, 0, 0],
            leftLowerArm: [RIGHT, 0, 0],
            leftHand: [0, 0, 0],
          }
        : {
            rightUpperArm: [0, 0, 0],
            rightLowerArm: [RIGHT, 0, 0],
            rightHand: [0, 0, 0],
          }),
    });
    const hand: IAutoMovieResolvedBone =
      bones[AutoMovieEngineBoneIndex[wrist]]!;
    const grip: IAutoMovieVector3 = local(
      AutoMovieEngineVector3.add(
        hand.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          hand.worldRotation,
          pole.hands[0]!.socket,
        ),
      ),
    );
    const shoulders: IWalkPoleCarriageHold["shoulders"] = {
      left: local(bones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition),
      right: local(
        bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
      ),
    };

    // The lower hand ahead of the trunk's middle, as far across as its
    // grip's distance along the line reaches at the carry.
    const level: number =
      pole.fulcrum * Math.cos(radians(WALK_POLE_CARRIAGE_CARRY));
    const across: number =
      level > 0 ? degrees(Math.asin(Math.min(1, Math.abs(grip.x) / level))) : 0;
    const fulcrum: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      grip,
      AutoMovieEngineVector3.scale(
        prepareLine(carrying)(WALK_POLE_CARRIAGE_CARRY, across),
        pole.fulcrum,
      ),
    );

    // The plant's elevation: the vault's straight top arm at the grip's
    // neutral angle to the pole, its end on the floor
    // (`walkPoleFrame.plant`).
    const time: number | undefined =
      plant === undefined ? undefined : cutAt(context.cut!, events, duration);
    const planted: IWalkPoleFramePlant | undefined =
      plant === undefined
        ? undefined
        : walkPoleFramePlant(
            root.y + (ofLeft ? shoulders.left : shoulders.right).y,
            context.body.measure.upperArm + context.body.measure.forearm,
            pole.length,
            walkPoleFrameNeutral(pole),
            plant.lean,
          );
    out.push({
      pole,
      shoulders,
      fulcrum,
      across,
      ...(time === undefined || planted === undefined
        ? {}
        : { drop: { time, elevation: planted.pole } }),
    });
  }
  return errors.length === 0
    ? { success: true, value: out, warnings }
    : { success: false, value: null, errors, warnings };
}
