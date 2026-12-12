import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineHingedArmSwivel,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieJointPose,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedFits,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { TrajectoryLimbSwivelsReader } from "../limb-swivel/TrajectoryLimbSwivelsReader";
import { trajectoryLimbSwivelsSwivels } from "../limb-swivel/trajectoryLimbSwivelsSwivels";
import type { IHumanFitted } from "./IHumanFitted";
import type { IHumanLegSeeds } from "./IHumanLegSeeds";
import type { IHumanPostureGrid } from "./IHumanPostureGrid";
import { humanLegSeedTimes } from "./humanLegSeedTimes";
import { prepareHumanLegSeeds } from "./prepareHumanLegSeeds";

/**
 * What a placed act's limb goals are closed from, solved once: the leg chain
 * (`prepareHumanLegSeeds`), the arms' swivel trajectory
 * (`trajectoryLimbSwivelsSwivels`), whose first knot places each arm as the
 * entry displays it, so an arm whose goal carries on across a cut keeps the
 * branch and swivel it was shown with, and, over a window in which nothing a
 * leg's fit reads moves, the legs' fit at its start.
 *
 * An arm is placed at its seed in closed form. A leg is only continued from
 * its own, since its plant and its contact's re-aim are its own fit's. An arm
 * the trajectory holds no seed for is fitted on its goal alone.
 * Parameter act: The composed act with its goals open.
 * Returns: The seeds at a second, clamped to the act.
 */
export function prepareHumanLimbSeeds(
  act: IHumanFitted,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedFits, IAutoMovieMotionError, null> {
  // The act's posture is sampled once on the leg seed grid; the arm swivels
  // read the same samples at every knot second they share with it.
  const times: readonly number[] = humanLegSeedTimes(act.end);
  const grid: IHumanPostureGrid = {
    times,
    postures: times.map((time: number): IAutoMovieMotionHumanPosture =>
      act.posture(time),
    ),
  };
  const legs: (t: number) => IHumanLegSeeds = prepareHumanLegSeeds(
    act.body,
    act,
    grid,
  );
  const solved: ReturnType<typeof trajectoryLimbSwivelsSwivels> = trajectoryLimbSwivelsSwivels({
    entry: entered(act),
    body: act.body,
    posture: act.posture,
    ...(act.share === false ? {} : { grid }),
    limbs: ARMS,
    span: { start: 0, end: act.end },
    instants: act.events.map(
      (event: IAutoMovieMotionEvent): number => event.time,
    ),
  });
  if (!solved.success) return solved;
  const arms: TrajectoryLimbSwivelsReader = solved.value;
  const { legsStill: still, end }: IHumanFitted = act;
  function near(
    requested: number,
  ): IAutoMovieMotionHumanResolveHumanPosture.INear {
    const t: number = Math.min(end, Math.max(0, requested));
    const { leftArm, rightArm }: ReturnType<TrajectoryLimbSwivelsReader> =
      arms(t);
    const { leftLeg, rightLeg }: IHumanLegSeeds =
      still !== undefined && still.start <= t && t < still.end ? {} : legs(t);
    return {
      ...(leftArm === undefined ? {} : { leftArm: prescribed(leftArm) }),
      ...(rightArm === undefined ? {} : { rightArm: prescribed(rightArm) }),
      ...(leftLeg === undefined ? {} : { leftLeg: continued(leftLeg) }),
      ...(rightLeg === undefined ? {} : { rightLeg: continued(rightLeg) }),
    };
  }
  const kept: IAutoMovieMotionHumanPreparedFits.ILegs | undefined =
    still === undefined ? undefined : keep(act, still, near(still.start));
  return { ...solved, value: { near, ...(kept === undefined ? {} : { legs: kept }) } };
}

/**
 * The arms, whose trajectory places them.
 */
const ARMS: readonly AutoMovieHumanLimb[] = ["leftArm", "rightArm"];

/**
 * A seed an arm is placed at.
 */
function prescribed(seed: IAutoMovieSwivelSeed): IAutoMovieSwivelNear {
  return {
    ...seed,
    tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
    prescribed: true,
  };
}

/**
 * A seed a leg is continued from.
 */
function continued(seed: IAutoMovieSwivelSeed): IAutoMovieSwivelNear {
  return { ...seed, tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION };
}

/**
 * Each arm's swivel and branch as the entry displays it.
 */
function entered({
  body,
  entry,
}: IHumanFitted): Partial<Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed>> {
  const leftArm: IAutoMovieSwivelSeed | null = prepareReadHumanLimbSeed(
    body,
    "leftArm",
  )(entry);
  const rightArm: IAutoMovieSwivelSeed | null = prepareReadHumanLimbSeed(
    body,
    "rightArm",
  )(entry);
  return {
    ...(leftArm === null ? {} : { leftArm }),
    ...(rightArm === null ? {} : { rightArm }),
  };
}

/**
 * The legs' fit at a window's start; none where a leg has no goal there.
 */
function keep(
  act: IHumanFitted,
  { start, end }: { start: number; end: number },
  near: IAutoMovieMotionHumanResolveHumanPosture.INear,
): IAutoMovieMotionHumanPreparedFits.ILegs | undefined {
  const posture: IAutoMovieMotionHumanPosture = act.posture(start);
  if (
    posture.limbs.leftLeg === undefined ||
    posture.limbs.rightLeg === undefined
  )
    return undefined;
  const fitted: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
    prepareResolveHumanPosture(act.body)(posture, { near });
  // A limb fit appends its solved records. Replay reads them in body order.
  const byBone: (IAutoMovieJointPose | undefined)[] = [];
  for (const joint of fitted.pose.joints)
    if (motionHumanChannel(joint.bone).endsWith("Leg"))
      byBone[AutoMovieEngineBoneIndex[joint.bone]] = joint;
  return {
    start,
    end,
    joints: act.body.skeleton.bones.map(
      ({ bone }): IAutoMovieJointPose | undefined =>
        byBone[AutoMovieEngineBoneIndex[bone]],
    ),
    seeds: {
      leftLeg: fitted.seeds.leftLeg ?? null,
      rightLeg: fitted.seeds.rightLeg ?? null,
    },
  };
}
