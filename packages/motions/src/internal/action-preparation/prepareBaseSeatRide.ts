import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import {
  prepareLiveHumanLegGoal as prepareHumanLegGoal,
} from "../pool-transitions/prepareLiveHumanLegGoal";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { IHumanPlan } from "./IHumanPlan";
import { prepareHumanPart } from "./prepareHumanPart";
import { prepareHumanPlan } from "./prepareHumanPlan";

/**
 * Keep the seated entry's existing ground plants while its seat moves.
 *
 * The carrying-frame split follows JoltPhysics 7f019b7,
 * Samples/Tests/Character/CharacterSpaceShipTest.cpp (MIT). Ground contact
 * remains independent of that frame, as in HumanSeesawRide.
 */
export function prepareBaseSeatRide(
  context: IAutoMovieMotionHumanActionContext,
  plan: IHumanPlan,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart> {
  const { entry, body }: IAutoMovieMotionHumanActionContext = context;
  if (entry.base.kind !== "seated") return { success: true, value: prepareHumanPlan(plan) };
  const seated: IAutoMovieMotionHumanPreparedPart = prepareHumanPlan({
    ...plan,
    base: entry.base,
  });
  const feet: readonly IAutoMovieMotionHumanEntryState.ISupport[] = entry.supports.filter(
    ({ part, kind, support }): boolean =>
      kind === "plant" && support.kind === "ground" &&
      ((part === "leftFoot" && entry.feet.left.planted) ||
        (part === "rightFoot" && entry.feet.right.planted)),
  );
  if (feet.length === 0) return { success: true, value: seated };
  const times: readonly number[] = [0, plan.end];
  const samples: readonly IAutoMovieMotionHumanPosture[] = times.map(
    (time): IAutoMovieMotionHumanPosture => plan.posture(time),
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body, ["hips", "leftUpperLeg", "rightUpperLeg"]);
  const poses: readonly IAutoMoviePose[] = samples.map(
    (posture): IAutoMoviePose => resolve({ ...posture, limbs: {} }).pose,
  );
  const posesOnSupport: IAutoMovieMotionHumanPreparedPart["tracks"][number][] = [];
  const plants: IAutoMovieMotionHumanPreparedContact[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const foot of feet) {
    const fitted: ReturnType<typeof track> = track(foot);
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) errors.push(...fitted.errors);
    else {
      posesOnSupport.push(fitted.value);
      plants.push({ ...foot, start: 0, end: 1 });
    }
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    ...seated,
    tracks: [...seated.tracks, ...posesOnSupport],
    contacts: [...seated.contacts, ...plants],
  });
  const result: ReturnType<typeof prepareBaseSeatRide> = errors.length === 0
    ? { success: true, value }
    : { success: false, value, errors };
  return warnings.length === 0 ? result : { ...result, warnings };

  function track({ part }: IAutoMovieMotionHumanEntryState.ISupport): ReturnType<typeof prepareHumanLimbTrackResult> {
    const side: AutoMovieHumanSide = part === "leftFoot" ? "left" : "right";
    const foot: IAutoMovieMotionHumanEntryState.IFoot = entry.feet[side];
    const goal: ReturnType<typeof prepareHumanLegGoal> = prepareHumanLegGoal(
      body,
      side,
    );
    return prepareHumanLimbTrackResult({
      start: 0,
      end: plan.end,
      body,
      limb: `${side}Leg`,
      command: "AutoMovieMotionHumanBase.ride",
      ...(context.work === undefined ? {} : { work: context.work }),
      keys: times.map(
        (time, i): IHumanLimbKey => ({
          type: "stop",
          time,
          pose: poses[i]!,
          goal: {
            ...goal(samples[i]!, foot, false),
            reach: "exact",
            rotation: foot.rotation,
          },
        }),
      ),
    });
  }
}
