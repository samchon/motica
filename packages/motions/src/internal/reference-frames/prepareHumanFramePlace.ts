import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSweepRotation,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetPlace,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_TARGET_DEFAULTS } from "./HUMAN_TARGET_DEFAULTS";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import type { IHumanFrameSolves } from "./IHumanFrameSolves";
import { ORIGIN } from "./ORIGIN";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import { prepareHumanFrameAboveKnee } from "./prepareHumanFrameAboveKnee";
import { prepareHumanFrameBehindHead } from "./prepareHumanFrameBehindHead";
import { prepareHumanFrameBoxCarry } from "./prepareHumanFrameBoxCarry";
import { prepareHumanFrameChinOnFists } from "./prepareHumanFrameChinOnFists";
import { prepareHumanFrameClasp } from "./prepareHumanFrameClasp";
import { prepareHumanFrameHipSeat } from "./prepareHumanFrameHipSeat";
import { prepareHumanFrameLimbPlace } from "./prepareHumanFrameLimbPlace";
import { prepareHumanFramePosedPlace } from "./prepareHumanFramePosedPlace";
import { prepareHumanFramePosture } from "./prepareHumanFramePosture";
import { prepareHumanFrameShoulder } from "./prepareHumanFrameShoulder";
import { prepareHumanLapFrame } from "./prepareHumanLapFrame";
import { prepareHumanPresentedFrame } from "./prepareHumanPresentedFrame";
import { prepareHumanTargetFallback } from "./prepareHumanTargetFallback";
import { prepareRefusedFrameTarget } from "./prepareRefusedFrameTarget";
import { prepareStillFrameTarget } from "./prepareStillFrameTarget";
import { readHumanPostureRootFrame } from "./readHumanPostureRootFrame";
import { readWorldFrameTarget } from "./readWorldFrameTarget";
import { refuseHumanFramePlaceLeg } from "./refuseHumanFramePlaceLeg";
import { refuseHumanFrameSide } from "./refuseHumanFrameSide";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A default place, taken in the performer's floor frame at its entry: the
 * place's point and normal (`humanTargetFallback`), +X the
 * performer's left made orthogonal to the normal. A side moves a place that
 * states no lateral offset before that shoulder.
 */
export function prepareHumanFramePlace(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTargetPlace,
  solves: IHumanFrameSolves,
): EntityStage {
  if (target.name === "lap")
    return (binding: IEntityBinding): IEntityReader =>
      readWorldFrameTarget(prepareHumanLapFrame(context, target.entity, binding));
  if (target.name === "presented") {
    const refusal: IHumanMotionAbortProps | undefined = refuseHumanFrameSide(
      target,
    );
    if (refusal !== undefined)
      return prepareRefusedFrameTarget(context.subject, refuseHumanMotion(refusal));
    return prepareStillFrameTarget({
      type: "offset",
      of: { type: "root" },
      transform: prepareHumanPresentedFrame(context, target.side!),
    });
  }
  if (target.name === "boxCarry") {
    if (target.side !== undefined)
      return prepareRefusedFrameTarget(context.subject, refuseHumanMotion({
        kind: "parameter",
        axis: "target.side",
        value: target.side,
        reason: "a boxCarry place is centred on both carry sockets",
        fix: "omit the side",
      }));
    if (target.limb === "leg")
      return prepareRefusedFrameTarget(
        context.subject,
        refuseHumanMotion(refuseHumanFramePlaceLeg(target)),
      );
    return prepareHumanFramePosedPlace(
      context,
      prepareHumanFrameBoxCarry(context),
    );
  }
  if (target.name === "shoulder" || target.name === "hipSeat") {
    const refusal: IHumanMotionAbortProps | undefined = refuseHumanFrameSide(
      target,
    );
    if (refusal !== undefined)
      return prepareRefusedFrameTarget(context.subject, refuseHumanMotion(refusal));
    const side: AutoMovieHumanSide = target.side!;
    if (target.name === "shoulder")
      return prepareHumanFramePosedPlace(context, prepareHumanFrameShoulder(context, side));
    const seat: ReturnType<typeof prepareHumanFrameHipSeat> =
      prepareHumanFrameHipSeat(context, side);
    return seat.success
      ? prepareHumanFramePosedPlace(context, seat.value)
      : prepareRefusedFrameTarget(context.subject, seat);
  }
  if (
    target.name === "carry" ||
    target.name === "hang" ||
    target.name === "clasp" ||
    target.name === "behindHead" ||
    target.name === "chinOnFists" ||
    target.name === "aboveKnee"
  ) {
    // A place on the performer's own body rides it: read on the posture so
    // far at the second, and returned on the root, so the frame's motion is
    // the body's.
    const refusal: IHumanMotionAbortProps | undefined =
      refuseHumanFrameSide(target);
    if (refusal !== undefined)
      return prepareRefusedFrameTarget(context.subject, refuseHumanMotion(refusal));
    const side: AutoMovieHumanSide = target.side!;
    if (target.name === "behindHead") {
      const behind: ReturnType<typeof prepareHumanFrameBehindHead> =
        prepareHumanFrameBehindHead(context, side, solves.behindHead!);
      return (binding: IEntityBinding): IEntityReader => {
        const read: ReturnType<typeof prepareHumanFramePosture> =
          prepareHumanFramePosture(context, binding.before);
        return readWorldFrameTarget((film: number, input?: HumanPostureAt): ReturnType<typeof behind> => {
          const placed: ReturnType<typeof behind> = behind(read(film - context.offset, input));
          return placed.success ? placed : locateHumanFrameFailure(placed, context.subject, film);
        });
      };
    }
    if (target.name === "aboveKnee") {
      const above: ReturnType<typeof prepareHumanFrameAboveKnee> =
        prepareHumanFrameAboveKnee(context, side, target.normal ?? "surface");
      return above.success
        ? prepareHumanFramePosedPlace(context, above.value)
        : prepareRefusedFrameTarget(context.subject, above);
    }
    const frame: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform =
      target.name === "clasp"
        ? prepareHumanFrameClasp(context, side)
        : target.name === "chinOnFists"
          ? prepareHumanFrameChinOnFists(context, side)
          : prepareHumanFrameLimbPlace(
              context, target.name, side, target.limb ?? "arm", solves.carry ?? 0,
            );
    const offset: number = context.offset;
    return (binding: IEntityBinding): IEntityReader => {
      const read: ReturnType<typeof prepareHumanFramePosture> = prepareHumanFramePosture(context, binding.before);
      return {
        shape: { type: "offset", of: { type: "root" }, transform: ORIGIN },
        at: (
          film: number,
          input?: HumanPostureAt,
        ): ReturnType<IEntityReader["at"]> => {
          const posture: IAutoMovieMotionHumanPosture = read(
            film - offset,
            input,
          );
          return {
            success: true,
            value: {
              type: "offset",
              of: { type: "root" },
              transform: AutoMovieEngineRigidTransform.prepareRelative(
                readHumanPostureRootFrame(posture),
              )(frame(posture)),
            },
          };
        },
      };
    };
  }
  const defaults: IAutoMovieMotionHumanTarget.IDefault =
    HUMAN_TARGET_DEFAULTS[target.name];
  const side: AutoMovieHumanSide | undefined = target.side;
  const shifted: IAutoMovieMotionHumanTarget.IDefault =
    side === undefined || defaults.lateral !== undefined
      ? defaults
      : { ...defaults, lateral: side === "left" ? 1 : -1 };
  const placed: IAutoMovieMotionHumanTarget.IPlace = prepareHumanTargetFallback(
    context.body,
    shifted,
  )(context.entry.posture);
  const y: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(placed.normal);
  const left: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      context.entry.posture.yaw,
    ),
    { x: 1, y: 0, z: 0 },
  );
  const x: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(
      left,
      AutoMovieEngineVector3.scale(y, AutoMovieEngineVector3.dot(left, y)),
    ),
  );
  const z: IAutoMovieVector3 = AutoMovieEngineVector3.cross(x, y);
  const out: number[] = [0, 0, 0, 1];
  AutoMovieEngineSweepRotation.fromBasis(
    [x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z],
    0,
    3,
    6,
    out,
    0,
  );
  return prepareStillFrameTarget({
    type: "world",
    transform: {
      position: placed.point,
      rotation: { x: out[0]!, y: out[1]!, z: out[2]!, w: out[3]! },
    },
  });
}
