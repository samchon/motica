import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanReachGoalStage,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareFitHumanFixedWrist } from "../hand-kinematics/prepareFitHumanFixedWrist";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanOutgoingTrackSecond } from "../prepared-track-sampling/humanOutgoingTrackSecond";
import { admitHumanMeasuredReach as admittedReach } from "../reach-placement/admitHumanMeasuredReach";
import { humanReachTrajectoryLive } from "../reach-placement/humanReachTrajectoryLive";
import { humanReachTrajectoryPartner } from "../reach-placement/humanReachTrajectoryPartner";
import { prepareCheckHumanReach } from "../reach-placement/prepareCheckHumanReach";
import { observeHumanReach } from "../reach-placement/observeHumanReach";
import { prepareFixedHumanReachLower } from "../reach-placement/prepareFixedHumanReachLower";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { humanTracePlace } from "../trace-placement/humanTracePlace";
import { prepareHumanTrunkReachLower } from "../trunk-pose/prepareHumanTrunkReachLower";
import type { IClimb } from "./IClimb";
import type { IGap } from "./IGap";
import type { IRecruit } from "./IRecruit";
import type { ITraced } from "./ITraced";
import type { ITrajectory } from "./ITrajectory";
import { mm } from "./mm";
import { pointsOf } from "./pointsOf";
import { prepareRising } from "./prepareRising";
import { prepareTurning } from "./prepareTurning";
import { withParts } from "./withParts";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The recourse of every goal, trace and between-stroke stage beyond the arm's
 * reach within its margin at its arrival on the displayed body beneath,
 * climbing the ladder in order:
 * a lean is listed for the
 * trunk's one lean of the arm's goals (`AutoMovieMotionHumanTrunk.within`), from the stage's reach to the upright instant (the arm's return,
 * or the action's end), held to the action's end at the need read at the
 * arrival for a last stage the arm stays on; a lowering is the least upright crouch
 * (`AutoMovieMotionHumanTrunk.crouch`) that sinks the shoulder within reach;
 * a turn the least turn of the trunk about the vertical
 * (`AutoMovieMotionHumanTrunk.turn`) that swings it within reach; a rise the
 * least heel rise onto both balls (`AutoMovieMotionHumanFoot.rock`) that
 * lifts it within reach, held from the goal's arrival to its leave; each
 * recruited once for the act, as far as its farthest goal needs. A step is
 * the base's one adjustment step toward the goal's stance
 * (`AutoMovieMotionHumanStep.stance`, walked by
 * `AutoMovieMotionHumanStep.toward`) within the approach, taken once. A rung that
 * cannot close the gap where the target lies (a lowering for a target above
 * the shoulder or too far out, a turn beyond the trunk's twist, a rise for a
 * target below the shoulder) is passed; a ladder with no rung left refuses
 * the goal.
 */
export function recourse(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IArm<string>,
  trajectory: ITrajectory,
  uses: IAutoMovieMotionHumanDefault.IUse[],
): IAutoMovieResult<readonly IAutoMovieMotionHumanPreparedPart[], IAutoMovieMotionError, null> {
  /** One endpoint of a between-stroke stage. */
  interface IStrokeEndpoint {
    /** Which endpoint of the stroke the goal names. */
    axis: "from" | "to";

    /** The endpoint's effector goal. */
    goal: IAutoMovieMotionHumanEffectorGoal;
  }

  /** A between-stroke endpoint that lies beyond the arm's standing reach. */
  interface IStrokeMiss {
    /** Which endpoint of the stroke missed reach. */
    axis: "from" | "to";

    /** The reach gap at the stroke's arrival. */
    gap: IGap;

    /** The endpoint's distance from the shoulder, metres. */
    distance: number;

    /** Whether the endpoint targets the performer's own body. */
    own: boolean;
  }
  const arm: IAutoMovieMotionHumanReach.Limb =
    props.side === "left" ? "leftArm" : "rightArm";
  const upright: number =
    props.upright === undefined
      ? (trajectory.end ?? props.phases.end)
      : props.phases.time(props.upright);
  if (props.upright !== undefined && upright < trajectory.relax)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "upright",
      value: props.upright,
      reason: `the body is upright at ${upright} s, before the arm leaves its last goal at ${trajectory.relax} s`,
      fix: "name an upright instant at or after the last stage's leave",
    });
  // What every stage of the act climbs: the rungs an act states, or the
  // defaults'.
  const stated: boolean = props.recourse !== undefined;
  const valued: IAutoMovieMotionHumanDefault.IValued | undefined = stated
    ? undefined
    : AutoMovieMotionHumanDefaults.value(context, { key: "reach.recourse" });
  const ladder: readonly IAutoMovieMotionHumanDefault.Recourse[] =
    props.recourse ??
    (Array.isArray(valued?.value)
      ? (valued.value as readonly IAutoMovieMotionHumanDefault.Recourse[])
      : []);
  const leanable: boolean = ladder.some(
    (rung: IAutoMovieMotionHumanDefault.Recourse): boolean => rung === "lean",
  );
  const uprightName: string = props.upright ?? props.back ?? "end";
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  function frameAt(target: IAutoMovieMotionFrameTarget, posture: IAutoMovieMotionHumanPosture, time: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    const read: ReturnType<typeof frameAt> =
      prepareHumanFrame(context, target)((): IAutoMovieMotionHumanPosture => posture).at(time);
    if (read.success) warnings.push(...(read.warnings ?? []));
    return read;
  }
  const check: ReturnType<typeof prepareCheckHumanReach> =
    prepareCheckHumanReach(context.body, arm);
  const fixing: boolean = props.stages.some(
    (stage: IAutoMovieMotionHumanReach.IStage<string>): boolean =>
      stage.type === "goal" && stage.fixedWrist === true,
  );
  const fixedFit: ReturnType<typeof prepareFitHumanFixedWrist> | undefined = fixing
    ? prepareFitHumanFixedWrist(context.body, props.side) : undefined;
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> | undefined = fixing
    ? prepareAssembleHumanPosture(context.body) : undefined;
  const lowerFixed: ReturnType<typeof prepareFixedHumanReachLower> | undefined =
    fixedFit !== undefined && ladder.includes("lower")
      ? prepareFixedHumanReachLower(context, props.side, fixedFit) : undefined;
  const rising: (gap: IGap) => number | null = prepareRising(context);
  const turning: (gap: IGap) => number | null = prepareTurning(context);
  function climbed(so: IClimb): IClimb {
    return { ...so, climbed: true };
  }
  // The trunk has one owner per act, so each rung recruits it once: as deep
  // and as far as its farthest goal needs, from the first goal it serves to
  // the upright instant.
  function recruit(
    known: IRecruit | undefined,
    amount: number,
    from: string,
    opening: number,
    arrival: number,
    leave: number,
  ): IRecruit {
    if (known === undefined)
      return {
        amount,
        from,
        rise: arrival - opening,
        fall: Math.max(0, upright - Math.max(leave, arrival)),
      };
    return Math.abs(amount) > Math.abs(known.amount)
      ? { ...known, amount }
      : known;
  }
  const warnings: IAutoMovieMotionError[] = [];
  const climb = props.stages.reduce<IClimb | IAutoMovieResult.IFailure<null, IAutoMovieMotionError>>(
    (
      so,
      stage: IAutoMovieMotionHumanReach.IStage<string>,
      i: number,
    ) => {
      if ("success" in so) return so;
      // A traced path's farthest point is offered to the act's lean over the
      // trace, as a goal's target is, so the whole path stays within reach.
      if (stage.type === "trace") {
        const trace: ITraced = trajectory.traces![so.traces]!;
        const passed: IClimb = {
          ...so,
          traces: so.traces + 1,
          opened: trace.end,
          openedName: stage.end,
        };
        if (!(stated && leanable)) {
          const observed: ReturnType<typeof beneath> = beneath(trace.start);
          if (!observed.success) return observed;
          warnings.push(...(observed.warnings ?? []));
          const posture: IAutoMovieMotionHumanPosture = observed.value;
          const located: ReturnType<typeof frameAt> = frameAt(trace.frame, posture, trace.start);
          if (!located.success) return located;
          const frame: IAutoMovieRigidTransform = located.value;
          const shoulder: IAutoMovieVector3 = check(posture, frame.position).root;
          const admitted: ReturnType<typeof admittedReach> = admittedReach(
            context,
            {
              limb: arm,
              side: props.side,
              effector: trace.effector,
              ...(leanable ? {} : { margin: { type: "share", share: 1 } }),
            },
            uses,
          );
          if (!admitted.success) return admitted;
          warnings.push(...(admitted.warnings ?? []));
          const reach: number = admitted.value;
          let missed: boolean = false;
          for (const [index, point] of trace.points.entries()) {
            const distance: number = AutoMovieEngineVector3.distance(
              shoulder,
              humanTracePlace(frame, point),
            );
            if (distance <= reach) continue;
            missed = true;
            if (leanable) break;
            const k: number = index % trace.count;
            return refuseHumanMotion({
              kind: "reach",
              axis: `stages[${trace.index}].path.points[${k}]`,
              value: distance,
              feasible: { kind: "range", minimum: 0, maximum: reach, unit: "m" },
              reason: `at ${trace.start} s, point ${k} lies ${mm(distance)} mm from the ${props.side} shoulder, beyond the arm's ${mm(reach)} mm`,
              fix: "move the path or the performer nearer, so every point is within the arm's reach at the path's smallest and largest drawn size",
            });
          }
          if (!missed) return passed;
        }
        const read: IClimb = stated ? passed : climbed(passed);
        // Every point of the path, at either size a pass can be drawn at,
        // is kept within reach by the one lean: a lean that brings the
        // farthest point in may carry another out.
        return {
          ...read,
          leans: [
            ...read.leans,
            ...pointsOf(trace).map(
              (
                goal: IAutoMovieMotionHumanEffectorGoal,
              ): IAutoMovieMotionHumanTrunk.IWithinLean => ({
                goal,
                side: props.side,
                start: so.opened,
                time: trace.start,
                holdEnd: trace.end,
                end: Math.max(upright, trace.end),
              }),
            ),
          ],
        };
      }
      if (stage.type === "stroke") {
        const reachTime: number = props.phases.time(stage.start);
        const leaveTime: number = props.phases.time(stage.end);
        const passed: IClimb = {
          ...so,
          opened: leaveTime,
          openedName: stage.end,
        };
        if (stage.stroke.type !== "between") return passed;
        const endpoints: readonly IStrokeEndpoint[] = [
          { axis: "from", goal: stage.stroke.from },
          { axis: "to", goal: stage.stroke.to },
        ];
        const leansOf = (): IAutoMovieMotionHumanTrunk.IWithinLean[] =>
          endpoints
            .filter(
              ({ goal }: IStrokeEndpoint): boolean =>
                !(
                  humanReachTrajectoryLive(context, goal.target) &&
                  humanReachTrajectoryPartner(context, goal.target) ===
                    undefined
                ),
            )
            .map(
              ({ goal }: IStrokeEndpoint): IAutoMovieMotionHumanTrunk.IWithinLean => ({
                goal,
                side: props.side,
                start: so.opened,
                time: reachTime,
                holdEnd: leaveTime,
                end: Math.max(upright, leaveTime),
              }),
            );
        if (stated && ladder[0] === "lean") {
          const offered: IAutoMovieMotionHumanTrunk.IWithinLean[] = leansOf();
          return offered.length === 0
            ? passed
            : { ...passed, leans: [...passed.leans, ...offered] };
        }
        const observed: ReturnType<typeof beneath> = (
          so.fixedLower === undefined
            ? beneath
            : prepareHumanBeneathObservation(withParts(context, [so.fixedLower]))
        )(reachTime);
        if (!observed.success) return observed;
        warnings.push(...(observed.warnings ?? []));
        const posture: IAutoMovieMotionHumanPosture = observed.value;
        const misses: IStrokeMiss[] = [];
        for (const { axis, goal } of endpoints) {
          const located: ReturnType<typeof frameAt> = frameAt(goal.target, posture, reachTime);
          if (!located.success) return located;
          const frame: IAutoMovieRigidTransform = located.value;
          const target: IAutoMovieVector3 =
            goal.offset === undefined
              ? frame.position
              : AutoMovieEngineRigidTransform.preparePoint(frame)(
                  goal.offset.position,
                );
          const { root: shoulder, distance }: IAutoMovieMotionHumanReach.ICheck =
            check(posture, target);
          const admitted: ReturnType<typeof admittedReach> = admittedReach(
            context,
            {
              limb: arm,
              side: props.side,
              effector: goal.effector,
              ...(goal.margin === undefined ? {} : { margin: goal.margin }),
            },
            uses,
          );
          if (!admitted.success) return admitted;
          warnings.push(...(admitted.warnings ?? []));
          const reach: number = admitted.value;
          if (distance > reach)
            misses.push({
              axis,
              gap: { shoulder, target, reach, pivot: posture.root },
              distance,
              own:
                humanReachTrajectoryLive(context, goal.target) &&
                humanReachTrajectoryPartner(context, goal.target) === undefined,
            });
        }
        if (misses.length === 0) return passed;
        const worst: IStrokeMiss = misses.reduce(
          (best: IStrokeMiss, next: IStrokeMiss): IStrokeMiss =>
            next.distance - next.gap.reach > best.distance - best.gap.reach
              ? next
              : best,
        );
        const own: boolean = misses.some(
          (miss: IStrokeMiss): boolean => miss.own,
        );
        const on: IClimb = own ? passed : climbed(passed);
        for (const rung of own ? [] : ladder) {
          if (rung === "lean")
            return {
              ...on,
              leans: [...on.leans, ...leansOf()],
            };
          if (rung === "lower") {
            if (on.fixedLower !== undefined) continue;
            let drop: number | null = 0;
            for (const { gap } of misses) {
              const needed: number | null =
                gap.target.y > gap.shoulder.y
                  ? null
                  : prepareHumanTrunkReachLower(gap.reach)(gap);
              if (needed === null) {
                drop = null;
                break;
              }
              drop = Math.max(drop, needed);
            }
            if (drop === null) continue;
            return {
              ...on,
              lower: recruit(
                on.lower,
                drop,
                so.openedName,
                so.opened,
                reachTime,
                leaveTime,
              ),
            };
          }
          if (rung === "turn") {
            let yaw: number | null = null;
            for (const { gap } of misses) {
              const needed: number | null = turning(gap);
              if (
                needed === null ||
                (yaw !== null && Math.sign(needed) !== Math.sign(yaw))
              ) {
                yaw = null;
                break;
              }
              if (yaw === null || Math.abs(needed) > Math.abs(yaw))
                yaw = needed;
            }
            if (yaw === null) continue;
            return {
              ...on,
              turn: recruit(
                on.turn,
                yaw,
                so.openedName,
                so.opened,
                reachTime,
                leaveTime,
              ),
            };
          }
          if (rung === "step") {
            if (on.stepped !== undefined) return on;
            const placed = AutoMovieMotionHumanStep.stance(context, {
                goals: endpoints.map(
                  ({ goal }: IStrokeEndpoint): IAutoMovieMotionHumanEffectorGoal =>
                    goal,
                ),
                candidates: ["stay", "step"],
              });
            if (!placed.success) return placed;
            warnings.push(...(placed.warnings ?? []));
            const stance: IAutoMovieMotionHumanStep.IStance = placed.value;
            if (stance.candidate === "stay") continue;
            return {
              ...on,
              stepped: {
                root: stance.root,
                from: so.openedName,
                to: stage.start,
              },
            };
          }
          // A rise onto the toes only lifts the shoulder.
          if (rung === "rise") {
            let angle: number | null = 0;
            for (const { gap } of misses) {
              const needed: number | null =
                gap.target.y > gap.shoulder.y ? rising(gap) : null;
              if (needed === null) {
                angle = null;
                break;
              }
              angle = Math.max(angle, needed);
            }
            if (angle === null) continue;
            return {
              ...on,
              risen:
                on.risen === undefined
                  ? {
                      angle,
                      from: so.openedName,
                      peak: stage.start,
                      until: stage.end,
                    }
                  : {
                      ...on.risen,
                      angle: Math.max(on.risen.angle, angle),
                      until: stage.end,
                    },
            };
          }
        }
        return refuseHumanMotion({
          kind: "reach",
          axis: `stages[${i}].stroke.${worst.axis}.target`,
          value: worst.distance,
          feasible: {
            kind: "range",
            minimum: 0,
            maximum: worst.gap.reach,
            unit: "m",
          },
          reason: `at ${reachTime} s the ${props.side} arm reaches ${mm(worst.gap.reach)} mm from the displayed shoulder within its margin, and the target lies ${mm(worst.distance)} mm away with no recourse left to close the gap`,
          fix: "bring the target nearer, widen the margin, or add a rung such as lean to the recourse",
        });
      }
      if (stage.type !== "goal") return so;
      const reachTime: number = props.phases.time(stage.start);
      const leaveTime: number =
        stage.end === undefined ? reachTime : props.phases.time(stage.end);
      // A last stage the arm stays on holds its goal to the action's end
      // (`trajectory.relax`), so the lean serving it holds as long. Its need is
      // read at the arrival alone and kept, as a hold whose base and goal are
      // fixed keeps its pose (`IWithinLean.readEnd`).
      const kept: boolean =
        stage.end === undefined &&
        i === props.stages.length - 1 &&
        trajectory.end === undefined;
      const goal: IAutoMovieMotionHumanReachGoalStage<string>["goal"] =
        stage.goal;
      const leaning: IAutoMovieMotionHumanTrunk.IWithinLean = {
        goal,
        side: props.side,
        start: so.opened,
        time: reachTime,
        holdEnd: kept ? trajectory.relax : Math.max(reachTime, leaveTime),
        ...(kept ? { readEnd: reachTime } : {}),
        end: Math.max(upright, kept ? trajectory.relax : leaveTime),
      };
      const passed: IClimb = {
        ...so,
        opened: leaveTime,
        openedName: stage.end ?? stage.start,
      };
      const own: boolean =
        humanReachTrajectoryLive(context, goal.target) &&
        humanReachTrajectoryPartner(context, goal.target) === undefined;
      if (!own && stated && ladder[0] === "lean")
        return { ...passed, leans: [...passed.leans, leaning] };
      // A fixed touch lies at a wrist with an assigned turn. Its grip offset
      // extends the limb only in the direction that turn gives it.
      const fixedWrist: boolean = stage.fixedWrist === true;
      const baseTime: number = fixedWrist
        ? humanOutgoingTrackSecond(reachTime, props.phases.end)
        : reachTime;
      const observed: ReturnType<typeof beneath> = (
        so.fixedLower === undefined
          ? beneath
          : prepareHumanBeneathObservation(withParts(context, [so.fixedLower]))
      )(baseTime);
      if (!observed.success) return observed;
      warnings.push(...(observed.warnings ?? []));
      const posture: IAutoMovieMotionHumanPosture = observed.value;
      const wrist: ReturnType<typeof observeHumanReach<IAutoMovieHumanLimbGoal>> | undefined = fixedWrist
        ? observeHumanReach(trajectory.read, posture, reachTime)
        : undefined;
      if (wrist !== undefined && !wrist.success) return wrist;
      warnings.push(...(wrist?.warnings ?? []));
      const fixed: IAutoMovieHumanLimbGoal | undefined = wrist?.value;
      let target: IAutoMovieVector3;
      if (fixed !== undefined) target = fixed.point;
      else {
        const located: ReturnType<typeof frameAt> = frameAt(goal.target, posture, reachTime);
        if (!located.success) return located;
        const frame: IAutoMovieRigidTransform = located.value;
        target =
          goal.offset === undefined
            ? frame.position
            : AutoMovieEngineRigidTransform.preparePoint(frame)(
                goal.offset.position,
              );
      }
      const { root: shoulder, distance }: IAutoMovieMotionHumanReach.ICheck =
        check(posture, target);
      const admitted: ReturnType<typeof admittedReach> = admittedReach(
        context,
        {
          limb: arm,
          side: props.side,
          effector: fixedWrist
            ? { type: "hand", side: props.side, surface: "wrist" }
            : goal.effector,
          ...(goal.margin === undefined ? {} : { margin: goal.margin }),
        },
        uses,
      );
      if (!admitted.success) return admitted;
      warnings.push(...(admitted.warnings ?? []));
      const reach: number = admitted.value;
      if (distance <= reach) {
        if (fixed === undefined) return passed;
        const tested: ReturnType<NonNullable<typeof fixedFit>> = fixedFit!(
          assemble!(posture).pose, fixed, [], context.offset + reachTime,
        );
        if (!tested.success) return tested;
        warnings.push(...(tested.warnings ?? []));
        if (tested.value.held) return passed;
      }
      const on: IClimb = own ? passed : climbed(passed);
      const gap: IGap = { shoulder, target, reach, pivot: posture.root };
      const above: boolean = gap.target.y > gap.shoulder.y;
      for (const rung of own ? [] : ladder) {
        if (rung === "lean")
          return {
            ...on,
            leans: [...on.leans, leaning],
          };
        if (rung === "lower") {
          if (on.fixedLower !== undefined) continue;
          if (fixed !== undefined) {
            const part: ReturnType<ReturnType<typeof prepareFixedHumanReachLower>> = lowerFixed!(
              {
                phases: props.phases,
                start: so.openedName,
                end: uprightName,
                rise: reachTime - so.opened,
                fall: Math.max(0, upright - Math.max(leaveTime, reachTime)),
              },
              reachTime,
              baseTime,
              reach,
              trajectory.read,
            );
            if (!part.success) return part;
            warnings.push(...(part.warnings ?? []));
            if (part.value !== undefined)
              return { ...on, lower: undefined, fixedLower: part.value };
            continue;
          }
          const drop: number | null = above
            ? null
            : prepareHumanTrunkReachLower(reach)(gap);
          if (drop === null) continue;
          return {
            ...on,
            lower: recruit(
              on.lower,
              drop,
              so.openedName,
              so.opened,
              reachTime,
              leaveTime,
            ),
          };
        }
        if (rung === "turn") {
          const yaw: number | null = turning(gap);
          if (yaw === null) continue;
          return {
            ...on,
            turn: recruit(
              on.turn,
              yaw,
              so.openedName,
              so.opened,
              reachTime,
              leaveTime,
            ),
          };
        }
        if (rung === "step") {
          if (on.stepped !== undefined) return on;
          const placed = AutoMovieMotionHumanStep.stance(context, {
              goals: [stage.goal],
              candidates: ["stay", "step"],
            });
          if (!placed.success) return placed;
          warnings.push(...(placed.warnings ?? []));
          const stance: IAutoMovieMotionHumanStep.IStance = placed.value;
          if (stance.candidate === "stay") continue;
          return {
            ...on,
            stepped: { root: stance.root, from: so.openedName, to: stage.start },
          };
        }
        // A rise onto the toes only lifts the shoulder.
        if (rung === "rise") {
          const angle: number | null = above ? rising(gap) : null;
          if (angle === null) continue;
          return {
            ...on,
            risen:
              on.risen === undefined
                ? {
                    angle,
                    from: so.openedName,
                    peak: stage.start,
                    until: stage.end ?? stage.start,
                  }
                : { ...on.risen, angle: Math.max(on.risen.angle, angle) },
          };
        }
      }
      const attitude: boolean = fixed !== undefined && distance <= reach;
      return refuseHumanMotion({
        kind: "reach",
        axis: `stages[${i}].goal.target`,
        value: attitude ? undefined : distance,
        feasible: attitude
          ? null
          : { kind: "range", minimum: 0, maximum: reach, unit: "m" },
        reason: attitude
          ? `at ${reachTime} s no available recourse places the ${props.side} wrist at the fixed contact's attitude`
          : `at ${reachTime} s the ${props.side} arm reaches ${mm(reach)} mm from the displayed shoulder within its margin, and the target lies ${mm(distance)} mm away with no recourse left to close the gap`,
        fix: attitude
          ? "allow a supporting body adjustment or choose another contact"
          : "bring the target nearer, widen the margin, or add a rung such as lean to the recourse",
      });
    },
    {
      opened: trajectory.start,
      openedName: props.start ?? "start",
      traces: 0,
      climbed: false,
      leans: [],
    },
  );
  if ("success" in climb) return withContactWarnings(climb, { warnings });
  const parts: IAutoMovieMotionHumanPreparedPart[] = [];
  function place(result: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined {
    warnings.push(...(result.warnings ?? []));
    if (!result.success) return { ...result, ...(warnings.length === 0 ? {} : { warnings }) };
    parts.push(result.value);
    return undefined;
  }
  const { lower, fixedLower, turn, risen, stepped } = climb;
  if (fixedLower !== undefined) parts.push(fixedLower);
  else if (lower !== undefined) {
    const refusal: ReturnType<typeof place> = place(AutoMovieMotionHumanTrunk.crouch(context, {
        phases: props.phases,
        start: lower.from,
        end: uprightName,
        rise: lower.rise,
        fall: lower.fall,
        depth: lower.amount,
        pitch: 0,
      }));
    if (refusal !== undefined) return refusal;
  }
  if (turn !== undefined) {
    const refusal: ReturnType<typeof place> = place(AutoMovieMotionHumanTrunk.turn(context, {
      phases: props.phases,
      start: turn.from,
      end: uprightName,
      rise: turn.rise,
      fall: turn.fall,
      by: { type: "yaw", degrees: turn.amount },
    }));
    if (refusal !== undefined) return refusal;
  }
  if (risen !== undefined)
    for (const foot of ["left", "right"] as const) {
      const refusal: ReturnType<typeof place> = place(AutoMovieMotionHumanFoot.rock(context, {
          phases: props.phases,
          side: foot,
          point: "ball",
          angle: risen.angle,
          start: risen.from,
          peak: risen.peak,
          holdEnd: risen.until,
          end: uprightName,
      }));
      if (refusal !== undefined) return refusal;
    }
  if (stepped !== undefined) {
    const step: ReturnType<typeof AutoMovieMotionHumanStep.toward> = AutoMovieMotionHumanStep.toward(context, {
      phases: props.phases,
      target: { type: "world", transform: stepped.root },
      start: stepped.from,
      end: stepped.to,
    });
    const refusal: ReturnType<typeof place> = place(step);
    if (refusal !== undefined) return refusal;
  }
  if (climb.leans.length !== 0) {
    const refusal: ReturnType<typeof place> = place(AutoMovieMotionHumanTrunk.within(withParts(context, parts), {
        leans: climb.leans,
      }));
    if (refusal !== undefined) return refusal;
  }
  // The prepared body owns the ladder it used, including when a caller rebinds the arm.
  const first = parts[0];
  if (climb.climbed && valued !== undefined && first !== undefined)
    parts[0] = { ...first, defaults: [...first.defaults, valued.use] };
  return { success: true, value: parts, ...(warnings.length === 0 ? {} : { warnings }) };
}
