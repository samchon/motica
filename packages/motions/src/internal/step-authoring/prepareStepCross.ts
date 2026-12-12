import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStep,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareLowerHumanPosture } from "../body-kinematics/prepareLowerHumanPosture";
import type { ICross as ICurtsyCrossCross } from "../curtsy/curtsy-cross/ICross";
import { curtsyCross } from "../curtsy/curtsyCross";
import { prepareHumanFootSockets } from "../foot-support/prepareHumanFootSockets";
import { prepareHumanFootSole } from "../foot-support/prepareHumanFootSole";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanLegArc } from "../limb-chain-placement/prepareHumanLegArc";
import { prepareMotionIntervalLinear } from "../phase-clock/prepareMotionIntervalLinear";
import {
  prepareLiveHumanLegGoal as prepareHumanLegGoal,
} from "../pool-transitions/prepareLiveHumanLegGoal";
import { admitStepGround } from "../prepared-tracks/prepare-step-footwork/admitStepGround";
import { prepare as prepareStepFootworkPrepare } from "../prepared-tracks/prepare-step-footwork/prepare";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";

/**
 * Place the outgoing cross from curtsy.ts (e18bc0389) on its supporting floor.
 * The caller supplies the lateral distance and landing on the action clock.
 * The weight transfer ends as the stepping foot leaves the floor.
 */
export function prepareStepCross<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  { phases, time, side, by }: IAutoMovieMotionHumanStep.ICross<Instant>,
): ReturnType<typeof prepareStepFootworkPrepare> {
  const ground = admitStepGround(context);
  if (!ground.success) return ground;
  const distance = admitHumanNumericRange("by", by, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
  });
  if (!distance.success) return distance;
  const clock = readHumanValidation(context, () => phases.time(time));
  if (!clock.success) return clock;
  const land: number = clock.value;
  const landing = admitHumanNumericRange("time", land, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!landing.success) return landing;
  const leave: number = (18 / 35) * land;
  const front: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const support: IAutoMovieMotionHumanFoot.IPlacement = context.entry.feet[front];
  const stepping: IAutoMovieMotionHumanFoot.IPlacement = context.entry.feet[side];
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const frame: IAutoMovieMotionHumanFrame = {
    origin: entry.root,
    yaw: entry.yaw,
  };
  const local: ReturnType<typeof prepareHumanFrameLocal> = prepareHumanFrameLocal(
    frame,
  );
  const world: ReturnType<typeof prepareHumanFramePoint> = prepareHumanFramePoint(
    frame,
  );
  const frontAnkle: IAutoMovieVector3 = local(support.ankle);
  const rearAnkle: IAutoMovieVector3 = local(stepping.ankle);
  const frontSole: IAutoMovieVector3[] = prepareHumanFootSole(context.body, front)(
    support,
  );
  const rearSole: IAutoMovieVector3[] = prepareHumanFootSole(context.body, side)(
    stepping,
  );
  const entered: IAutoMovieResolvedBones =
    context.body.poseResolution.resolveMap(context.entry.pose);
  const heights: number[] = [
    ...prepareHumanFootSockets(context.body, front)(entered),
    ...prepareHumanFootSockets(context.body, side)(entered),
  ].map(({ point }): number => point.y);
  const floor: number = Math.min(...heights);
  const sign: number = front === "left" ? 1 : -1;
  if (
    (frontAnkle.x - rearAnkle.x) * sign <= 0 ||
    heights.some((height): boolean => height - floor > AutoMovieEngineFilmTolerance.SITE)
  )
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: context.entry.base.kind,
      reason: "crossing starts with the feet uncrossed and flat on one floor",
      fix: "stand with both soles flat and the feet uncrossed",
    });
  const { crossed, length, transfer, approach }: ICurtsyCrossCross = curtsyCross(
    frame,
    { front: frontAnkle, rear: rearAnkle },
    {
      front: frontSole.map((point): number => local(point).z),
      rear: rearSole.map((point): number => local(point).z),
    },
    front,
    stepping.rotation,
  );
  const target: IAutoMovieMotionHumanFoot.IPlacement = {
    ankle: world({ ...local(crossed.ankle), x: frontAnkle.x + sign * by }),
    rotation: crossed.rotation,
  };
  const swing: ReturnType<typeof prepareHumanLegArc> = prepareHumanLegArc(
    stepping,
    target,
    0.2 * length,
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const weighting: (t: number) => number = prepareMotionIntervalLinear(
    0,
    leave,
  );
  const crossing: (t: number) => number = prepareMotionIntervalLinear(
    leave,
    land,
  );
  const lower: ReturnType<ReturnType<typeof prepareLowerHumanPosture>> =
    prepareLowerHumanPosture(context.body)();
  const frontGoal: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    context.body,
    front,
  );
  const rearGoal: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
    context.body,
    side,
  );
  function posture(
    root: IAutoMovieVector3,
    rear: IAutoMovieMotionHumanFoot.IPlacement,
    planted: boolean,
  ): IAutoMovieMotionHumanPosture {
    const carried: IAutoMovieMotionHumanPosture = {
      ...entry,
      root: world(root),
    };
    return {
      ...carried,
      limbs: {
        ...entry.limbs,
        [`${front}Leg`]: frontGoal(carried, support, true),
        [`${side}Leg`]: rearGoal(carried, rear, planted),
      },
    };
  }
  const transferDrop: number = lower(posture(transfer, stepping, true)).root.y - entry.root.y;
  const landingDrop: number = lower(posture(approach, target, true)).root.y - entry.root.y;
  return prepareStepFootworkPrepare(context, {
    end: phases.end,
    required: [0, leave, land, phases.end],
    side,
    axis: "by",
    value: by,
    events: [{ name: time, time: land }],
    swings: [{ start: leave, end: land }],
    read: (t: number): IAutoMovieMotionHumanPosture => {
      const weight: number = share(weighting(t));
      const u: number = share(crossing(t));
      const foot: IAutoMovieMotionHumanFoot.IPlacement = swing(u);
      const ankle: IAutoMovieVector3 = local(foot.ankle);
      return posture(
        {
          x: transfer.x * weight,
          y: transferDrop * weight + (landingDrop - transferDrop) * u,
          z: transfer.z * weight + (approach.z - transfer.z) * u,
        },
        {
          ...foot,
          ankle: world({ ...ankle, z: ankle.z - length * u * (1 - u) }),
        },
        t <= leave || land <= t,
      );
    },
  });
}
