import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { FADE as HUMAN_SEGMENT_CLOCK_FADE } from "../../action-placement/human-segment-clock/FADE";
import { preparePosedHumanArmClearance } from "../../arm-clearance/HumanArmClearance";
import { motionHumanArmBase } from "../../arm-motion-phrases/motionHumanArmBase";
import { prepareHumanArmObservationSite } from "../../arm-observation/prepareHumanArmObservationSite";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { flip as humanArmMirrorFlip } from "../../arm-trajectory/human-arm-mirror/flip";
import type { IProblem as IHumanArmTrajectoryProblem } from "../../arm-trajectory/human-arm-trajectory/IProblem";
import { humanArmTrajectoryGrid } from "../../arm-trajectory/humanArmTrajectoryGrid";
import { inspectHumanArmFaceTrajectory } from "../../arm-trajectory/kinematics/inspectHumanArmFaceTrajectory";
import type {
  IAdmittedHumanArmTrajectory,
} from "../../arm-trajectory/solver/IAdmittedHumanArmTrajectory";
import {
  prepareAdmittedHumanArmTrajectory,
} from "../../arm-trajectory/solver/prepareAdmittedHumanArmTrajectory";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { mirrorHumanArmRefusal } from "../../bone-symmetry/mirrorHumanArmRefusal";
import { preparePosedHumanFrame } from "../../frame-composition/preparePosedHumanFrame";
import type { IPrepareToolPlaybackProps } from "./IPrepareToolPlaybackProps";
import type { IWaypoint } from "./IWaypoint";
import { prepareArmGoal } from "./prepareArmGoal";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import type { IWorst } from "../../arm-trajectory/human-arm-trajectory-model/IWorst";

/**
 * Lay the native trajectory and refine only intervals with a measured face miss.
 */
export function prepareTrajectory(
  props: IPrepareToolPlaybackProps,
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPosture.IPlacement["placed"] | undefined, IAutoMovieMotionError, null> {
  const { body, side, ready, recover, clock, plan, work }: IPrepareToolPlaybackProps = props;
  const tool: typeof plan.wields = plan.wields;
  const hand: AutoMovieHumanoidBone = side === "left" ? "leftHand" : "rightHand";
  if (
    work === undefined ||
    tool?.side !== side ||
    (!plan.contacts.some((contact) => contact.part === hand) &&
      !plan.hands?.includes(side)) ||
    segment.context.carrier !== undefined ||
    segment.entryTime !== segment.offset ||
    segment.end !== segment.offset + plan.end ||
    person.layers.length !== 0 ||
    person.overlays.length !== 0 ||
    person.segments.some((one) => one.stops.length !== 0) ||
    (segment.transition !== undefined &&
      segment.transition.kind !== "redirect" &&
      segment.transition.cut + segment.transition.duration >
        segment.offset + ready) ||
    person.holds.some(
      (hold) =>
        hold.source !== segment &&
        hold.start <= segment.end &&
        segment.entryTime <= hold.end + HUMAN_SEGMENT_CLOCK_FADE &&
        (hold.side !== side || hold.prop !== tool.prop),
    )
  )
    return { success: true, value: undefined };
  const posedAt: ReturnType<typeof preparePosedHumanFrame> = preparePosedHumanFrame(body);
  const channels: readonly AutoMovieHumanLimb[] = [
    side === "left" ? "leftArm" : "rightArm",
  ];
  const postureAt: IAutoMovieMotionHumanActionPlan.Read =
    plan.preparePosture?.(channels) ?? plan.posture;
  const shownAt: typeof segment.composed.read = segment.composed.read;
  const goalOf: (
    limbs: IAutoMovieMotionHumanPosture["limbs"],
  ) => IAutoMovieHumanLimbGoal | undefined = prepareArmGoal(side);
  const observe: ReturnType<typeof prepareHumanArmObservationSite> =
    prepareHumanArmObservationSite(body, { side, disc: 0 });
  const anglesOf: ReturnType<typeof prepareHumanArmAnglesAngles> =
    prepareHumanArmAnglesAngles(side);
  const times: number[] = humanArmTrajectoryGrid({
    start: 0,
    ready,
    relax: recover,
    end: plan.end,
    knots: clock.instants.map((event) => event.time),
  });
  function at(time: number): IAutoMovieResult<IWaypoint, IAutoMovieMotionError, null> {
    const goal: ReturnType<typeof goalOf> = goalOf(postureAt(time, body.projection).limbs);
    if (goal === undefined || goal.on !== undefined)
      return refuseHumanMotion({
        kind: "reach",
        axis: "on",
        value: time,
        reason: "the tool's working face has no fixed world goal",
        fix: "place the work on a stationary support",
      }, segment.offset + time);
    const pose: IAutoMoviePose = posedAt(shownAt(segment.offset + time).posture);
    // The knots at both joins of the work carry its site: the trajectory
    // passes each of them once, and the pieces on both sides share it.
    const target: IWaypoint["site"] =
      time < ready || recover < time ? undefined : observe(pose, goal);
    const site: IWaypoint["site"] =
      target === undefined
        ? undefined
        : {
            ...target,
            limits: [
              ...(target.limits ?? []),
              // The tool face stays on its work within how far a held contact
              // site may lie from it on film
              // (`AutoMovieEngineFilmTolerance.SITE`, 5 mm).
              {
                contact: target.contact,
                bound: AutoMovieEngineFilmTolerance.SITE,
              },
            ],
          };
    return { success: true, value: { time, pose, goal, site } };
  }
  const knots: IWaypoint[] = [];
  const errors: IAutoMovieMotionError[] = [];
  function insert(instants: readonly number[]): void {
    for (const time of instants) {
      const waypoint: ReturnType<typeof at> = at(time);
      if (waypoint.success) knots.push(waypoint.value);
      else errors.push(...waypoint.errors);
    }
  }
  insert(times);
  if (errors.length !== 0) return { success: false, value: null, errors };
  const rest: ReturnType<typeof anglesOf> = anglesOf(knots[0]!.pose);
  const back: ReturnType<typeof anglesOf> = anglesOf(knots.at(-1)!.pose);
  const reaching: (t: number) => number = clock.ratio("reaching", "ready");
  const recovering: (t: number) => number = clock.ratio("recover", "end");
  function lay(
    knots: readonly IWaypoint[],
  ): IAutoMovieResult<IAdmittedHumanArmTrajectory, IAutoMovieMotionError, null> {
    const problem: IHumanArmTrajectoryProblem = {
      body,
      times: knots.map(({ time }) => time),
      arms: [{ side, rest, back, sites: knots.map(({ site }) => site) }],
      bases: knots.map(({ pose, goal, site }) =>
        motionHumanArmBase(pose, [{ goal, holding: site !== undefined }]),
      ),
      ratio: (t) => reaching(t) - recovering(t),
    };
    const laid: IAdmittedHumanArmTrajectory = prepareAdmittedHumanArmTrajectory(problem, [
      knots.map(({ pose, site }) =>
        site === undefined ? undefined : anglesOf(pose),
      ),
    ]);
    if (!laid.admitted) {
      const worst: IWorst = laid.read.evaluation!.worst;
      const refusal: IAutoMovieMotionError = toHumanMotionError({
        kind: "reach",
        axis: worst.axis,
        value: worst.value,
        reason: worst.what,
        fix: "put the work where the tool can reach and leave it with the arm clear",
      }, segment.offset + knots[worst.at]!.time);
      return {
        success: false,
        value: null,
        errors: [side === "left" ? mirrorHumanArmRefusal(refusal) : refusal],
      };
    }
    return { success: true, value: laid };
  }
  const mirrored: boolean = side === "left";
  const contact: IAutoMovieVector3 = mirrored ? humanArmMirrorFlip(work.contact) : work.contact;
  const face: typeof work.face = mirrored
    ? (t: number): IAutoMovieVector3 => humanArmMirrorFlip(work.face(t))
    : work.face;
  // Bound after narrowing: the hoisted `inspect` below reads it.
  const targetSpeed: number = work.speed;
  function inspect(
    laid: IAdmittedHumanArmTrajectory,
  ): ReturnType<typeof inspectHumanArmFaceTrajectory> {
    return inspectHumanArmFaceTrajectory({
      trajectory: laid,
      rates: laid.read.rates!,
      ready,
      recover,
      contact,
      target: face,
      targetSpeed,
    });
  }
  let laid: ReturnType<typeof lay> = lay(knots);
  if (!laid.success) return laid;
  let checked: ReturnType<typeof inspect> = inspect(laid.value);
  while (checked.misses.length !== 0) {
    insert(checked.misses);
    if (errors.length !== 0) return { success: false, value: null, errors };
    knots.sort((a: IWaypoint, b: IWaypoint): number => a.time - b.time);
    // Inserting a position changes the shared derivatives, so reread every
    // contact and swept constraint on the rebuilt trajectory.
    laid = lay(knots);
    if (!laid.success) return laid;
    checked = inspect(laid.value);
  }
  if (checked.unsupported === true) return { success: true, value: undefined };
  const unresolved: typeof checked.uncertain = checked.uncertain;
  if (unresolved !== undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis: "on",
      value: unresolved.time,
      reason:
        unresolved.metres === undefined
          ? `the prepared tool face could not be certified within ${HUMAN_ARM_TRAJECTORY_TOLERANCE} mm of its work throughout the stroke`
          : `the prepared tool face misses its work by ${(unresolved.metres * 1000).toFixed(2)} mm at ${unresolved.time.toFixed(3)} s`,
      fix: "put the work within the arm's continuous reach",
    }, segment.offset + unresolved.time);
  const read: (typeof laid.value.trajectories)[number] = laid.value.trajectories[0]!;
  const fingers: IAutoMovieMotionHumanPosture["joints"] = props.fingers;
  const [upper, lower, wrist]: readonly AutoMovieHumanoidBone[] =
    side === "left"
      ? ["leftUpperArm", "leftLowerArm", "leftHand"]
      : ["rightUpperArm", "rightLowerArm", "rightHand"];
  function writes(bone: AutoMovieHumanoidBone): boolean {
    return bone === upper || bone === lower || bone === wrist || fingers[bone] !== undefined;
  }
  const posed: ReturnType<typeof preparePosedHumanArmClearance> =
    preparePosedHumanArmClearance(side);
  function placed(
    t: number,
    pose: IAutoMoviePose,
    demanded?: readonly AutoMovieHumanoidBone[],
  ): IAutoMoviePose {
    if (demanded !== undefined && !demanded.some(writes)) return pose;
    const arm: IAutoMovieMotionHumanArmClearance.IArm = read(t);
    return posed(pose, arm);
  }
  return { success: true, value: placed };
}
