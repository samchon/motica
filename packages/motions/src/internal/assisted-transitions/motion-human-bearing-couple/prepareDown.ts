import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanBearingDownLie,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  humanPostureHeadingAngles,
} from "../../body-kinematics/humanPostureHeadingAngles";
import { turnHumanPosture } from "../../body-kinematics/turnHumanPosture";
import {
  prepareHumanSettle,
} from "../../posture-curves/quintic/prepareHumanSettle";
import { IDENTITY } from "../../reference-frames/IDENTITY";
import { humanFrameHeading } from "../../reference-frames/humanFrameHeading";
import { humanFrameTurn } from "../../reference-frames/humanFrameTurn";
import type { IWindow } from "./IWindow";
import type { Posture } from "./Posture";

/**
 * The set-down: the body leaves the ride at `to` and settles into its own entry
 * posture, standing on the floor straight below where it rode, in the bearer's
 * root frame, so a bearer still walking puts it down where it has brought it.
 * The ride's movement after `to` fades out as the stand fades in.
 */
export function prepareDown(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.ICouple<string>,
  at: IWindow,
  bearer: IAutoMovieMotionHumanPerformerReader,
  ridden: Posture,
): ReturnType<typeof prepareHumanSettle> {
  const { phases }: typeof props = props;
  const back: string = props.back ?? props.end;
  const leaving: IAutoMovieMotionHumanPosture = ridden(at.end);
  const bearerRoot: IAutoMovieMotionHumanActionContext.IRoot =
    bearer.root(context.offset + at.end);
  const enteredRoot: IAutoMovieMotionHumanActionContext.IRoot =
    bearer.root(context.offset);
  const unyaw: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    humanFrameTurn(bearerRoot.yaw),
  );
  const below: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    unyaw,
    AutoMovieEngineVector3.subtract(
      turnHumanPosture(leaving).position,
      bearerRoot.position,
    ),
  );
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  // The floor the person entered on, in the bearer's root frame at `to`.
  const floor: number = entry.root.y - bearerRoot.position.y;
  const way: IAutoMovieMotionHumanBearing.ICoupleDown = props.down ?? {
    type: "stand",
  };
  const ground: IAutoMovieMotionFrameTarget = {
    type: "root",
    entity: props.partners.bearer,
  };
  // Standing: the person's own entry posture, as entered beside the
  // bearer. Lying: the body at rest laid on the floor along the heading it
  // rode, its root a half chest depth up on its back or front and a half
  // shoulder width up on a side.
  const lying: boolean = way.type === "lie";
  const side: IAutoMovieMotionHumanBearingDownLie["side"] =
    way.type === "lie" ? (way.side ?? "supine") : undefined;
  const target: IAutoMovieMotionHumanPosture = lying
    ? {
        root: {
          x: below.x,
          y:
            floor +
            (side === "left" || side === "right"
              ? context.body.measure.shoulderHalfWidth
              : context.body.measure.chestDepth / 2),
          z: below.z,
        },
        yaw:
          humanFrameHeading(turnHumanPosture(leaving).rotation) -
          bearerRoot.yaw,
        pitch: side === "prone" ? 90 : side === "supine" ? -90 : 0,
        roll: side === "left" ? -90 : side === "right" ? 90 : 0,
        joints: {},
        limbs: {},
      }
    : {
        root: {
          x: below.x,
          y: floor,
          z: below.z,
        },
        ...humanPostureHeadingAngles(
          AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.inverse(
              humanFrameTurn(enteredRoot.yaw),
            ),
            turnHumanPosture(entry).rotation,
          ),
        ),
        joints: entry.joints,
        limbs: {},
        ...(entry.digits === undefined ? {} : { digits: entry.digits }),
      };
  return prepareHumanSettle(context, {
    posture: target,
    frame: ground,
    // A lowering brings the hips down to the floor's height at the
    // window's middle, while the trunk is still half upright, so the
    // body slides down the bearer's thigh and the head reaches the floor
    // last (Clinical Skills 3.7; UCSF catch-and-glide).
    via: lying
      ? [
          {
            type: "offset",
            of: ground,
            transform: { position: target.root, rotation: IDENTITY },
          } satisfies IAutoMovieMotionFrameTarget,
        ]
      : [],
    before: ridden,
    start: at.end,
    end: at.back,
    ratio: phases.ratio(props.end, back),
  });
}
