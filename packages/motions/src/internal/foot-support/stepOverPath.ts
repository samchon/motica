import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionParams,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { PUSH as STEP_OVER_PUSH } from "../body-kinematics/step-over/PUSH";
import type { IObstacle as IHumanObstacleObstacle } from "../obstacle-clearance/human-obstacle/IObstacle";
import type { ILanding as IStepOverLandingLanding } from "../obstacle-clearance/step-over-landing/ILanding";
import type { ISwing as IStepOverPathSwingSwing } from "../obstacle-clearance/step-over-path-swing/ISwing";
import { stepOverLanding } from "../obstacle-clearance/stepOverLanding";
import { stepOverPathSwing } from "../obstacle-clearance/stepOverPathSwing";
import { HumanFootRotation } from "./HumanFootRotation";
import { RISE } from "./RISE";
import { STAND_TOE_OUT } from "./STAND_TOE_OUT";
import { prepareHumanFootRotation } from "./prepareHumanFootRotation";
import type { IClock as IStepOverPathClock } from "./step-over-path/IClock";
import type { IOfFootAtResult } from "./step-over-path/IOfFootAtResult";
import type { IPlan as IStepOverPathPlan } from "./step-over-path/IPlan";
import type { IWindow } from "./step-over-path/IWindow";
import { measureStart } from "./step-over-path/measureStart";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The footprints, timing and swings of a step over.
 * @param context The action's context.
 * @returns What the plan's pelvis and postures read: the body, the feet's
 * sides, the heading, the start, the footprints, the timing and the feet at a
 * second.
 * When the prop declares no edge or depth, or the
 * obstacle is too far, behind, too high or too deep to cross in one step.
 */
export function stepOverPath(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanActionParams["stepOver"]
  >,
  clock: IStepOverPathClock,
  obstacle: IHumanObstacleObstacle,
): IAutoMovieResult<IStepOverPathPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const lead: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    context.params.lead,
  );
  const trail: AutoMovieHumanSide = lead === "left" ? "right" : "left";
  const yaw: number = context.entry.posture.yaw;
  const measured: ReturnType<typeof measureStart> = measureStart(context, obstacle, lead);
  if (!measured.success) return measured;
  const { feet, origin, framed, leg, heelRoom, farthestLanding: farthest, standOff } = measured.value;
  const { minimum: toes, actual: near } = standOff;
  if (near < toes || near > leg)
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "obstacle",
      value: near,
      feasible: {
        kind: "range",
        minimum: toes,
        maximum: standOff.maximum,
        unit: "m",
      },
      reason: `the obstacle's near side is ${near.toFixed(3)} m ahead; stand ${toes.toFixed(3)} to ${standOff.maximum.toFixed(3)} m before it`,
      fix: "stand before the obstacle within that distance of its near side",
    }], 0, obstacle.at);
  const far: number = near + obstacle.depth;
  const nearest: number = far + heelRoom;
  if (nearest > farthest)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "obstacle",
      value: obstacle.depth,
      reason: `an obstacle ${obstacle.depth.toFixed(3)} m deep is too deep to cross in one step`,
      fix: "use a shallower obstacle",
    }], 0, obstacle.at);
  // Footprints: each foot from its start to beside the other beyond the
  // obstacle, on the floor it left or on the named landing surface.
  const rest: Record<AutoMovieHumanSide, number> = {
    left: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.x,
    right: body.rest[AutoMovieEngineBoneIndex.rightFoot]!.x,
  };
  const landed: ReturnType<typeof stepOverLanding> =
    stepOverLanding(
      context,
      framed,
      rest,
      nearest,
      Math.min(
        farthest,
        Math.max(nearest, near + far - framed.local(feet[lead]).z),
      ),
    );
  if (!landed.success) return landed;
  const { height: ground, z: landing }: IStepOverLandingLanding = landed.value;
  const end: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: framed.point({
      x: rest.left,
      y: ground + m.ankleHeight,
      z: landing,
    }),
    right: framed.point({
      x: rest.right,
      y: ground + m.ankleHeight,
      z: landing,
    }),
  };
  function heading(side: AutoMovieHumanSide): number {
    return yaw + (side === "left" ? STAND_TOE_OUT : -STAND_TOE_OUT);
  }
  const rotations: Record<
    AutoMovieHumanSide,
    ReturnType<typeof HumanFootRotation>
  > = {
    left: HumanFootRotation(heading("left"), 0),
    right: HumanFootRotation(heading("right"), 0),
  };
  const pitched: Record<
    AutoMovieHumanSide,
    ReturnType<typeof prepareHumanFootRotation>
  > = {
    left: prepareHumanFootRotation(heading("left"), 0),
    right: prepareHumanFootRotation(heading("right"), 0),
  };
  const flat: IStepOverPathPlan["flat"] = {
    left: (ankle: IAutoMovieVector3): IAutoMovieMotionHumanFoot.IPlacement => ({
      ankle,
      rotation: { ...rotations.left },
    }),
    right: (ankle: IAutoMovieVector3): IAutoMovieMotionHumanFoot.IPlacement => ({
      ankle,
      rotation: { ...rotations.right },
    }),
  };
  const { duration, leading, trailing }: IStepOverPathClock = clock;
  const windows: Record<AutoMovieHumanSide, IWindow> =
    lead === "left"
      ? { left: leading, right: trailing }
      : { left: trailing, right: leading };

  const {
    heeled,
    landingRocker,
    surface,
    prepareSmooth,
    departure,
    summit,
    envelopes,
    path,
  }: IStepOverPathSwingSwing = stepOverPathSwing({
    body,
    obstacle,
    origin,
    framed,
    near,
    far,
    ground,
    lead,
    trail,
    feet,
    end,
    heading,
    pitched,
    flat,
  });
  const leadSwing: (u: number) => IAutoMovieMotionHumanFoot.IPlacement = path(
    lead,
    0,
  );
  const trailSwing: (u: number) => IAutoMovieMotionHumanFoot.IPlacement = path(
    trail,
    -STEP_OVER_PUSH,
  );
  const swings: Record<
    AutoMovieHumanSide,
    (u: number) => IAutoMovieMotionHumanFoot.IPlacement
  > =
    lead === "left"
      ? { left: leadSwing, right: trailSwing }
      : { left: trailSwing, right: leadSwing };
  // The trail foot rises on its ball as the pelvis leaves it during the
  // lead swing, the forefoot rocker of a stance foot the body passes over.
  const rising: IStepOverPathPlan["rising"] = prepareSmooth(
    windows[lead].start,
    windows[lead].start + RISE * (windows[lead].end - windows[lead].start),
  );
  function prepareFootAt(
    side: AutoMovieHumanSide,
  ): (t: number) => IOfFootAtResult {
    const { start, end: last }: IWindow = windows[side];
    const before: (t: number) => IAutoMovieMotionHumanFoot.IPlacement =
      side === trail
        ? (t: number): IAutoMovieMotionHumanFoot.IPlacement =>
            heeled[side](feet[side], -STEP_OVER_PUSH * rising(t))
        : (): IAutoMovieMotionHumanFoot.IPlacement => flat[side](feet[side]);
    const after: IAutoMovieMotionHumanFoot.IPlacement = flat[side](end[side]);
    const swing: (ratio: number) => IAutoMovieMotionHumanFoot.IPlacement =
      swings[side];
    return (t: number): IOfFootAtResult => {
      if (t < start) return { placement: before(t), planted: true };
      if (t >= last) return { placement: { ...after }, planted: true };
      return { placement: swing((t - start) / (last - start)), planted: false };
    };
  }
  const footAt: IStepOverPathPlan["footAt"] = {
    left: prepareFootAt("left"),
    right: prepareFootAt("right"),
  };
  function prepareNeeded(
    side: AutoMovieHumanSide,
    socket: IAutoMovieMotionHumanFoot.Socket,
  ): (point: IAutoMovieVector3) => number {
    if (side === trail)
      return (point: IAutoMovieVector3): number =>
        origin.y + surface[trail](framed.local(point).z);
    const envelope: (z: number) => number = envelopes[socket];
    return (point: IAutoMovieVector3): number =>
      origin.y + envelope(framed.local(point).z);
  }
  // Each foot's three sockets' readers, in the sockets' order: heel, ball, toe.
  const needed: IStepOverPathPlan["needed"] = {
    left: [
      prepareNeeded("left", "heel"),
      prepareNeeded("left", "ball"),
      prepareNeeded("left", "toe"),
    ],
    right: [
      prepareNeeded("right", "heel"),
      prepareNeeded("right", "ball"),
      prepareNeeded("right", "toe"),
    ],
  };
  const value: IStepOverPathPlan = {
    body,
    lead,
    trail,
    yaw,
    feet,
    rest,
    end,
    flat,
    duration,
    windows,
    heeled,
    landingRocker,
    prepareSmooth,
    rising,
    rocker: prepareRocker(),
    footAt,
    needed,
  };
  return { ...measured, value };

  function prepareRocker(): IStepOverPathPlan["rocker"] {
    const rise: (height: number) => number = prepareSmooth(departure, summit);
    const raised: number = Math.max(0, end[trail].y - departure);
    const release: (t: number) => number = prepareSmooth(
      (trailing.start + trailing.end) / 2,
      trailing.end,
    );
    return (height: number, t: number): number => rise(
      height - raised * release(t),
    );
  }
}
