import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionFoothold,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionGround,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_FOOT_SOCKETS } from "../foot-support/HUMAN_FOOT_SOCKETS";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { UP } from "../reference-frames/UP";
import type { IHumanWalkPrint } from "../walk-footprints/IHumanWalkPrint";
import type { IHumanWalkGround } from "./IHumanWalkGround";
import type { IHumanWalkGroundFoot } from "./IHumanWalkGroundFoot";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Bind the walk's sole samples and admit each print against the terrain.
 * The engine owns sole alignment and support admission, following the
 * hit-normal ankle target in ozz-animation's `samples/foot_ik` at 744eb9d.
 * The displayed ankle is kept for entry and shifted from the admitted sole
 * position along its support normal for each new print.
 *
 * @param context The displayed entry and canonical foot geometry.
 * @param ground The terrain to read during preparation.
 * @returns The height and fitted footprint readers, or the unsupported entry findings.
 */
export function prepareHumanWalkGround(
  context: IAutoMovieMotionHumanActionContext,
  ground: IAutoMovieMotionGround,
): IAutoMovieResult<IHumanWalkGround, IAutoMovieMotionError, null> {
  const support: IAutoMovieMotionGround =
    ground.sample === undefined && ground.normal === undefined
      ? {
          height: (x: number, z: number): number => ground.height(x, z),
          normal: (): IAutoMovieVector3 => UP,
          ...(ground.friction === undefined
            ? {}
            : {
                friction: (x: number, z: number): number => ground.friction!(x, z),
              }),
        }
      : ground;
  function height({ x, z }: IAutoMovieVector3): number {
    return support.height(x, z);
  }
  const left: ReturnType<typeof prepareSide> = prepareSide("left");
  const right: ReturnType<typeof prepareSide> = prepareSide("right");
  if (!left.success || !right.success)
    return {
      success: false,
      value: null,
      errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
    };
  return { success: true, value: { height, left: left.value, right: right.value } };

  function prepareSide(side: AutoMovieHumanSide): IAutoMovieResult<IHumanWalkGroundFoot, IAutoMovieMotionError, null> {
    const { body, entry }: IAutoMovieMotionHumanActionContext = context;
    const { ankle, rotation, planted } = entry.feet[side];
    if (!planted)
      return humanValidationFailure(context, [{
        kind: "base",
        axis: "ground",
        value: side,
        reason: `the ${side} foot is not planted at terrain entry`,
        fix: "enter standing with both feet on the supplied ground",
      }], 0, ankle);
    const depth: number = -prepareHumanFootOffset(body, side, "sole")().y;
    const sole: IAutoMovieVector3[] = [];
    for (const socket of HUMAN_FOOT_SOCKETS) {
      const offset: IAutoMovieVector3 = prepareHumanFootOffset(body, side, socket)();
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        ankle,
        AutoMovieEngineQuaternion.rotateVector(rotation, offset),
      );
      const gap: number = point.y - height(point);
      if (
        gap < -AutoMovieEngineFilmTolerance.RIGID ||
        gap > AutoMovieEngineFilmTolerance.SITE
      )
        return humanValidationFailure(context, [{
          kind: "base",
          axis: "ground",
          value: gap,
          reason: `the displayed ${side} sole does not rest on the supplied ground`,
          fix: "match the entry stance to the terrain before walking",
        }], 0, point);
      sole.push({ ...offset, y: offset.y + depth });
    }
    return {
      success: true,
      value: { place },
    };

    function place(near: IAutoMovieVector3, yaw: number, time: number): IAutoMovieResult<Omit<IHumanWalkPrint, "side" | "yaw">, IAutoMovieMotionError, null> {
      const fit: ReturnType<typeof AutoMovieEngineMotionFoothold.find> =
        AutoMovieEngineMotionFoothold.find({
          near,
          heading: yaw,
          sole,
          ground: support,
          radius: 0,
        });
      const report: (finding: NonNullable<typeof fit.warnings>[number]) => IAutoMovieMotionError = (finding: NonNullable<typeof fit.warnings>[number]): IAutoMovieMotionError =>
        toHumanMotionError({
          kind: "affordance",
          axis: "ground",
          value: finding.value,
          reason: `the ${side} sole does not have a holding print (${finding.cause})`,
          feasible: finding.feasible,
          fix: finding.fix,
          performer: context.subject,
          source: finding,
        }, context.offset + time, near, finding.severity);
      const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = fit.warnings === undefined ? {} : { warnings: fit.warnings.map(report) };
      if (!fit.success)
        return { success: false, value: null, errors: fit.errors.map(report), ...notes };
      if (fit.value.slips)
        return { ...humanValidationFailure(context, [{
          kind: "affordance",
          axis: "ground",
          value: fit.value.demand,
          reason: `the ${side} sole would slip on that grade`,
          fix: "give the route a firm patch for each footfall",
        }], time, fit.value.position), ...notes };
      const { position: contact, normal, rotation } = fit.value;
      // A horizontal fit keeps the current ankle datum and heading exactly.
      if (normal.x === 0 && normal.z === 0)
        return { success: true, value: { ankle: { ...near, y: near.y + contact.y }, contact }, ...notes };
      return {
        success: true,
        value: {
          ankle: AutoMovieEngineVector3.addScaled(contact, normal, depth),
          rotation,
          contact,
        },
        ...notes,
      };
    }
  }
}
