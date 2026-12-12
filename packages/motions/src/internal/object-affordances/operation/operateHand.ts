import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanOperateDrive,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { prepareHumanArmTargetTarget } from "../../arm-targeting/prepareHumanArmTargetTarget";
import { prepareMotionClock } from "../../floor-support/kneeling/prepareMotionClock";
import {
  prepareHumanHandMovingTarget,
} from "../../hand-kinematics/prepareHumanHandMovingTarget";
import {
  prepareHumanHandTargetFrame,
} from "../../hand-kinematics/prepareHumanHandTargetFrame";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { prepareMoving as operateInsertPrepareMoving } from "../../striking-held/operate-insert/prepareMoving";
import { bend as operateHandBend } from "./operate-hand-2/bend";
import type { Bend as OperateHandBend } from "./operate-hand/Bend";
import type { IOperateHandFrame } from "./operate-hand/IOperateHandFrame";
import type { IOperateHandProps } from "./operate-hand/IOperateHandProps";
import type { IOperateHandResult } from "./operate-hand/IOperateHandResult";
import { flatButton } from "./operate-hand/flatButton";
import { prepare as operateStatePrepare } from "./operate-state/prepare";

/**
 * Prepare an operation's original hand geometry for its actual arm targets and
 * the lean's wrist-only reach observations.
 * Parameter context: The unchanged operation, canonical body and actual film start.
 * Parameter props: The fixed initial place, optional actual
 * articulation/hinge/tool, and original stroke clock.
 * Returns: Full current arm targets and world-metre wrist points from the
 * actual posture and stroke progress, an articulated part read at the
 * action-relative second given, else at the progress's stroke time.
 */
export function operateHand(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>,
  props: IOperateHandProps,
): IAutoMovieResult<IOperateHandResult, IAutoMovieMotionError, null> {
  const mechanism: IAutoMovieMotionHumanOperate.IMechanism =
    context.params.kind;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  if (mechanism.kind === "insert") {
    const insertion: ReturnType<typeof operateInsertPrepareMoving> =
      operateInsertPrepareMoving(
        context,
        mechanism,
        props.inserted!,
        props.place,
      );
    const wristAt: IOperateHandResult["wristAt"] = (
      posture: IAutoMovieMotionHumanPosture,
      ratio: number,
    ): IAutoMovieVector3 => insertion.wrist(posture, ratio).point;
    return { success: true, value: {
      target: insertion.target,
      wristAt,
      wrist: (posture: IAutoMovieMotionHumanPosture, ratio: number): ReturnType<IOperateHandResult["wrist"]> =>
        ({ success: true, value: wristAt(posture, ratio) }),
    } };
  }
  const options: IAutoMovieMotionHumanTarget.IHand = {
    surface: mechanism.kind === "button" ? "indexTip" : "grip",
    shape: mechanism.kind === "button" ? "point" : "relaxed",
    curl: mechanism.kind === "button" ? 0 : 40,
  };
  // A rigid prop's part moves by the mechanism's own geometry, prepared once
  // for the plan; an articulated one is posed by the prop.
  const rigid: ReturnType<typeof operateStatePrepare> | undefined =
    props.part === undefined
      ? operateStatePrepare(mechanism, props.place, props.hinge)
      : undefined;
  // A knob on a crank's arm spins free on its pin as the arm carries it
  // round the axle, so the hand keeps its attitude and only orbits; a knob
  // turned in place rolls the hand with it.
  const part: IAutoMovieMotionHumanOperateDrive.IPart | undefined = props.part;
  const crank: boolean =
    part !== undefined &&
    (context.prop(part.prop).prop.affordances ?? []).some(
      (a: IAutoMovieAffordance): boolean =>
        a.id === part.articulation && a.kind === "crank",
    );
  const rolls: boolean = mechanism.kind === "knob" && !crank;
  const start: number = props.clock.time("strokeStart");
  const end: number = props.clock.time("strokeEnd");
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  // The hand's turn a quarter about up, the side's way, read by every sample.
  const quarter: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    up,
  )(side === "left" ? -90 : 90);
  // The hand's target rows, the surface's offset read once.
  const emit: ReturnType<typeof prepareHumanArmTargetTarget> =
    prepareHumanArmTargetTarget(
      context.body,
      side,
      options.surface!,
      options.shape!,
    );

  // A ratio-only query retains the original adjacent-float inverse. The
  // displayed second may differ even at the same eased progress.
  const stroke: ReturnType<typeof prepareMotionClock> = prepareMotionClock(
    props.clock,
    "strokeStart",
    "strokeEnd",
  );
  function reached(ratio: number): number {
    let lo: number = start;
    let hi: number = end;
    if (ratio <= 0) return lo;
    if (ratio >= 1) return hi;
    for (;;) {
      const mid: number = (lo + hi) / 2;
      if (mid === lo || mid === hi) return mid;
      if (stroke.progress(mid) < ratio) lo = mid;
      else hi = mid;
    }
  }
  function frame(
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
    contact?: IAutoMovieMotionHumanOperateDrive.IPlace,
  ): IOperateHandFrame {
    const now: ReturnType<ReturnType<typeof operateStatePrepare>> = contact === undefined
      ? rigid!(ratio)
      : { ...contact, roll: rolls && mechanism.kind === "knob" ? mechanism.turn * ratio : 0 };
    const ahead: IAutoMovieVector3 = prepareHumanFramePoint({
      origin: { x: 0, y: 0, z: 0 },
      yaw: posture.yaw,
    })({ x: 0, y: 0, z: 1 });

    // Handles on upright faces take the original overhand orientation;
    // the knob's centred roll acts before its actual elbow is selected.
    const upright: boolean =
      mechanism.kind !== "button" && Math.abs(now.normal.y) < props.upright;
    const spin: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(now.normal)(
        mechanism.kind !== "knob"
          ? 0
          : (upright ? (side === "left" ? 90 : -90) : 0) +
              (rolls ? mechanism.turn / 2 - now.roll : 0),
      );
    // A flat button's face has no tangent in the direction of world up.
    const flat: boolean = mechanism.kind === "button" && flatButton(now.normal);
    return {
      place: upright
        ? {
            point: now.point,
            normal: AutoMovieEngineQuaternion.rotateVector(spin, up),
          }
        : now,
      forward:
        mechanism.kind === "button"
          ? flat
            ? ahead
            : up
          : upright
            ? AutoMovieEngineQuaternion.rotateVector(
                spin,
                AutoMovieEngineVector3.scale(
                  AutoMovieEngineVector3.normalize(
                    AutoMovieEngineVector3.cross(up, now.normal),
                  ),
                  side === "left" ? 1 : -1,
                ),
              )
            : mechanism.kind === "knob"
              ? AutoMovieEngineQuaternion.rotateVector(spin, ahead)
              : AutoMovieEngineQuaternion.rotateVector(quarter, ahead),
    };
  }
  if (
    rigid !== undefined &&
    (mechanism.kind === "button" || mechanism.kind === "slider")
  ) {
    const axis: IAutoMovieVector3 = rigid(0).normal;
    // The goal's point translates, while a facing button's or an upright
    // slider's hand orientation depends only on the rigid part.
    if (
      mechanism.kind === "button"
        ? !flatButton(axis)
        : Math.abs(axis.y) < props.upright
    ) {
      const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
      const fixed: IOperateHandFrame = frame(entry, 0);
      const contact: IAutoMovieMotionHumanTarget.IHand = {
        ...options,
        forward: fixed.forward,
      };
      const wrist: ReturnType<ReturnType<typeof prepareHumanHandTargetFrame>> =
        prepareHumanHandTargetFrame(
          context.body,
          side,
          fixed.place.normal,
          contact,
        )(entry);
      // The elbow's hint solved at the stroke's knots, not at every sample.
      const fitted: ReturnType<typeof operateHandBend> = operateHandBend(
        context,
        side,
        (ratio: number): ReturnType<Parameters<typeof operateHandBend>[2]> => {
          const placed: IAutoMovieMotionHumanHand.IWrist = wrist.place(
            rigid(ratio).point,
          );
          return { success: true, value: placed };
        },
      );
      if (!fitted.success) return fitted;
      const elbow: OperateHandBend = fitted.value;
      const wristAt: IOperateHandResult["wristAt"] = (
        _posture: IAutoMovieMotionHumanPosture,
        ratio: number,
      ): IAutoMovieVector3 => wrist.place(rigid(ratio).point).point;
      return { ...fitted, value: {
        target: (posture: IAutoMovieMotionHumanPosture, ratio: number): IAutoMovieMotionHumanArmTarget.ITarget => {
          const point: IAutoMovieVector3 = rigid(ratio).point;
          return emit({
            point,
            rotation: wrist.rotation,
            bend: elbow(posture, ratio, wrist.place(point).point),
            ...(contact.curl === undefined ? {} : { curl: contact.curl }),
          });
        },
        wristAt,
        wrist: (posture: IAutoMovieMotionHumanPosture, ratio: number): ReturnType<IOperateHandResult["wrist"]> =>
          ({ success: true, value: wristAt(posture, ratio) }),
        linearWrist: {
          get origin(): IAutoMovieVector3 {
            return props.place.point;
          },
          get travel(): number | undefined {
            return mechanism.travel;
          },
        },
      } };
    }
  }
  const hand: ReturnType<typeof prepareHumanHandMovingTarget> =
    prepareHumanHandMovingTarget(context.body, side, options);
  // The elbow's hint solved at the stroke's knots on the entry posture, the
  // part read at its stroke time, not at every sample.
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const fitted: ReturnType<typeof operateHandBend> = operateHandBend(
    context,
    side,
    (ratio: number): ReturnType<Parameters<typeof operateHandBend>[2]> => {
      const contact: ReturnType<IAutoMovieMotionHumanOperateDrive.IPart["place"]> | undefined =
        part?.place(ratio, context.offset + reached(ratio));
      if (contact?.success === false) return { ...contact, value: null };
      const current: ReturnType<typeof frame> = frame(entry, ratio, contact?.value);
      const turned: ReturnType<typeof hand.frame> = hand.frame(
        entry,
        current.place.normal,
        current.forward,
      );
      return {
        success: true,
        value: { point: turned.place(current.place.point).point, rotation: turned.rotation },
        ...(contact?.warnings === undefined ? {} : { warnings: contact.warnings }),
      };
    },
  );
  if (!fitted.success) return fitted;
  const elbow: OperateHandBend = fitted.value;
  function displayed(posture: IAutoMovieMotionHumanPosture, ratio: number, t?: number): IOperateHandFrame {
    const contact: ReturnType<IAutoMovieMotionHumanOperateDrive.IPart["place"]> | undefined =
      part?.place(ratio, context.offset + (t ?? reached(ratio)));
    for (const warning of contact?.warnings ?? []) context.notice?.(warning);
    if (contact?.success === false) {
      for (const error of contact.errors) context.notice?.(error);
      if (contact.value === null)
        throw new Error("An admitted operation lost its displayed contact.", { cause: contact });
    }
    return frame(posture, ratio, contact?.value ?? undefined);
  }
  return { ...fitted, value: {
    target: (
      posture: IAutoMovieMotionHumanPosture,
      ratio: number,
      t?: number,
    ): IAutoMovieMotionHumanArmTarget.ITarget => {
      const current: ReturnType<typeof frame> = displayed(posture, ratio, t);
      const turned: ReturnType<typeof hand.frame> = hand.frame(
        posture,
        current.place.normal,
        current.forward,
      );
      return emit({
        point: current.place.point,
        rotation: turned.rotation,
        bend: elbow(posture, ratio, turned.place(current.place.point).point),
        ...(options.curl === undefined ? {} : { curl: options.curl }),
      });
    },
    wrist: (
      posture: IAutoMovieMotionHumanPosture,
      ratio: number,
      t?: number,
    ): ReturnType<IOperateHandResult["wrist"]> => {
      const contact: ReturnType<IAutoMovieMotionHumanOperateDrive.IPart["place"]> | undefined =
        part?.place(ratio, context.offset + (t ?? reached(ratio)));
      if (contact?.success === false) return { ...contact, value: null };
      const current: IOperateHandFrame = frame(posture, ratio, contact?.value);
      return {
        success: true,
        value: hand.wrist(posture, current.place, current.forward).point,
        ...(contact?.warnings === undefined ? {} : { warnings: contact.warnings }),
      };
    },
    wristAt: (
      posture: IAutoMovieMotionHumanPosture,
      ratio: number,
      t?: number,
    ): IAutoMovieVector3 => {
      const current: ReturnType<typeof frame> = displayed(posture, ratio, t);
      return hand.wrist(posture, current.place, current.forward).point;
    },
  } };
}
