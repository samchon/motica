import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTurnHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDefaults,
} from "../../../authoring/AutoMovieMotionHumanDefaults";
import {
  humanPostureHeadingAngles,
} from "../../body-kinematics/humanPostureHeadingAngles";
import { turnHumanPosture } from "../../body-kinematics/turnHumanPosture";
import {
  prepareHumanSettle,
} from "../../posture-curves/quintic/prepareHumanSettle";
import { IDENTITY } from "../../reference-frames/IDENTITY";
import type { ILift } from "./ILift";
import type { IWindow } from "./IWindow";
import type { Posture } from "./Posture";
import { footloose } from "./footloose";

/**
 * The lift: the body settles from its entry onto the ride it holds at `from`,
 * expressed in the first bearer's resting bone and read live, so it meets a
 * moving bearer exactly there. Its root first rises to a point `lift.height`
 * above where it will ride, then crosses onto the bearer, so it goes over the
 * bearer, never through.
 */
export function prepareLift(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.ICouple<string>,
  coupling: IAutoMovieMotionCoupling,
  at: IWindow,
  bearer: IAutoMovieMotionHumanPerformerReader,
  ridden: Posture,
): IAutoMovieResult<ILift, IAutoMovieMotionError, null> {
  const { phases }: typeof props = props;
  const reach: string = props.reach ?? props.start;
  const landing: IAutoMovieMotionHumanPosture = ridden(at.start);
  const anchor: IAutoMovieResolvedBone = bearer.prepareBones()(
    context.offset + at.start,
  )[AutoMovieEngineBoneIndex[coupling.anchor]]!;
  const unturn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    anchor.worldRotation,
  );
  const placed: IAutoMovieMotionHumanTurnHumanPosture.ITurned =
    turnHumanPosture(landing);
  const root: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    unturn,
    AutoMovieEngineVector3.subtract(placed.position, anchor.worldPosition),
  );
  const target: IAutoMovieMotionHumanPosture = {
    root,
    ...humanPostureHeadingAngles(
      AutoMovieEngineQuaternion.multiply(unturn, placed.rotation),
    ),
    joints: landing.joints,
    limbs: placed.limbs,
    ...(landing.digits === undefined ? {} : { digits: landing.digits }),
  };
  const rise: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "lift.height" });
  // The lift leaves the floor: the entry's planted feet go with the body from
  // the lift's first instant, instead of staying on the floor while the root
  // rises and crosses onto the bearer (`footloose`).
  const lifting: IAutoMovieMotionHumanPosture = footloose(
    context.body,
    context.entry.posture,
    context.entry.pose,
  );
  const resting: IAutoMovieMotionFrameTarget = {
    type: "link",
    entity: props.partners.bearer,
    link: coupling.anchor,
  };
  const lift: ReturnType<typeof prepareHumanSettle> = prepareHumanSettle(context, {
      posture: target,
      frame: resting,
      via: [
        {
          type: "offset",
          of: {
            type: "offset",
            of: resting,
            transform: { position: root, rotation: IDENTITY },
          },
          transform: {
            position: { x: 0, y: rise.value, z: 0 },
            rotation: IDENTITY,
          },
          axes: "world",
        },
      ],
      before: (): IAutoMovieMotionHumanPosture => lifting,
      start: at.reach,
      end: at.start,
      ratio: phases.ratio(reach, props.start),
    });
  if (!lift.success) return lift;
  return { ...lift, value: { use: rise.use, posture: lift.value } };
}
