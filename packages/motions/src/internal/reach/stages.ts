import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";
import type { IHumanReachTrajectoryGoal } from "../reach-placement/IHumanReachTrajectoryGoal";
import type { IHumanReachTrajectoryHold } from "../reach-placement/IHumanReachTrajectoryHold";
import { humanReachTrajectoryTracked } from "../reach-placement/humanReachTrajectoryTracked";
import { prepareHumanReachTrajectory } from "../reach-placement/prepareHumanReachTrajectory";
import { readHumanReachEndBone as endBone } from "../reach-placement/readHumanReachEndBone";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { humanStrokeArm } from "../repeat-placement/humanStrokeArm";
import { humanReachVariationScatter } from "../seeded-variation/reach/humanReachVariationScatter";
import { prepareHumanReachVariationAimed } from "../seeded-variation/reach/prepareHumanReachVariationAimed";
import { humanTraceExtremes } from "../trace-placement/humanTraceExtremes";
import { prepareHumanTraceContacts } from "../trace-placement/prepareHumanTraceContacts";
import type { IHumanTracePathSpan } from "../trace-timing/IHumanTracePathSpan";
import type { IHumanTraceTimed } from "../trace-timing/IHumanTraceTimed";
import { prepareHumanTraceSurfaceSpans } from "../trace-timing/prepareHumanTraceSurfaceSpans";
import { prepareHumanTraceTimed } from "../trace-timing/prepareHumanTraceTimed";
import { readHumanTraceSurfaceStops } from "../trace-timing/readHumanTraceSurfaceStops";
import type { IStageLeft } from "./IStageLeft";
import type { ITrajectory } from "./ITrajectory";
import type { ITrajectoryKey } from "./ITrajectoryKey";
import { straight } from "./straight";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The goal stages of an arm or a leg as one trajectory: validated in clock order,
 * each goal stage read with its setback before and its retreat after.
 */
export function stages(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanReach.IArm<string>,
    "phases" | "stages" | "start" | "back"
  >,
  side: AutoMovieHumanSide,
  limb: "arm" | "leg",
  shape: IAutoMovieMotionHumanHand.Shape,
  entry: IAutoMovieVector3,
  uses: IAutoMovieMotionHumanDefault.IUse[],
  variations: IAutoMovieMotionHumanVariation.IUse[],
  reader: (
    goal: Omit<IHumanReachTrajectoryGoal, "bend">,
  ) => IAutoMovieResult<HumanReachTrajectoryRead, IAutoMovieMotionError, null>,
  entryRotation?: IAutoMovieQuaternion,
): IAutoMovieResult<ITrajectory, IAutoMovieMotionError, null> {
  const phases: IAutoMovieMotionHumanPhases<string> = props.phases;
  const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
  if (props.stages.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "stages",
      value: [],
      reason: "a reach needs at least one stage to move through",
      fix: "list the goals the limb reaches, in clock order",
    });
  const start: number = props.start === undefined
    ? 0
    : phases.time(props.start);
  const back: number | undefined =
    props.back === undefined ? undefined : phases.time(props.back);
  let contactKeys: Set<number> | undefined;
  let fixedWristKeys: Set<number> | undefined;
  const warnings: IAutoMovieMotionError[] = [];
  function prepareGoal(goal: Omit<IHumanReachTrajectoryGoal, "bend">): ReturnType<typeof reader> {
    const prepared: ReturnType<typeof reader> = reader(goal);
    warnings.push(...(prepared.warnings ?? []));
    return prepared;
  }
  // Each stage leaves the second it ends at, the effector it moved and what it
  // adds to the trajectory to the next.
  const staged: IStageLeft | IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =
    props.stages.reduce<IStageLeft | IAutoMovieResult.IFailure<null, IAutoMovieMotionError>>(
    (
      left,
      stage: IAutoMovieMotionHumanReach.IStage<string>,
      i: number,
    ) => {
      if ("success" in left) return left;
      const { previous, effector, holds } = left;
      const last: boolean = i === props.stages.length - 1;
      if (stage.type === "stroke") {
        const begins: number = phases.time(stage.start);
        const ends: number = phases.time(stage.end);
        const next: number = last
          ? (back ?? phases.end)
          : phases.time(props.stages[i + 1]!.start);
        if (
          !(
            previous < begins &&
            begins < ends &&
            (ends < next || (last && back === undefined))
          )
        )
          return refuseHumanMotion({
            kind: "parameter",
            axis: "stages",
            value: `${i}: ${stage.start}-${stage.end}`,
            reason: `stroke stage ${i} is out of clock order: it runs from ${begins} s to ${ends} s, after ${previous} s and before ${next} s`,
            fix: "list the stages in clock order, each started after the one before is left",
          });
        const stroke = humanStrokeArm(
          context,
          {
            stroke: stage.stroke,
            ...((stage.effector ?? effector) === undefined
              ? {}
              : { effector: (stage.effector ?? effector)! }),
            count: stage.count,
            start: begins,
            end: ends,
            ...(stage.events === undefined ? {} : { events: stage.events }),
            ...(stage.envelope === undefined
              ? {}
              : { envelope: stage.envelope }),
            ...(holds.length === 0 ? {} : { base: holds.at(-1)!.read }),
            reader: (goal: IAutoMovieMotionHumanEffectorGoal) =>
              reader({
                side,
                goal,
                shape,
                opening: begins,
                contact: begins,
                back: 0,
                uses,
                variations,
              }),
          },
        );
        if (stroke.warnings !== undefined) warnings.push(...stroke.warnings);
        if (!stroke.success) return stroke;
        const stroked: typeof stroke.value = stroke.value;
        variations.push(...stroked.variations);
        uses.push(...stroked.uses);
        return {
          ...left,
          previous: ends,
          holds: [...holds, stroked.hold],
          events: [...left.events, ...stroked.events],
          rests: [...left.rests, ...stroked.stops],
        };
      }
      if (stage.type === "trace") {
        const begins: number = phases.time(stage.start);
        const ends: number = phases.time(stage.end);
        const next: number = last
          ? (back ?? phases.end)
          : phases.time(props.stages[i + 1]!.start);
        // A trace may open the instant the goal before it is reached: the
        // goal arrives at rest and the path leaves at rest, so the two join.
        const prior: IAutoMovieMotionHumanReach.IStage<string> | undefined =
          props.stages[i - 1];
        const joined: boolean = prior?.type === "goal";
        if (
          !(
            (previous < begins || (joined && previous === begins)) &&
            begins < ends &&
            (ends < next || (last && back === undefined))
          )
        )
          return refuseHumanMotion({
            kind: "parameter",
            axis: "stages",
            value: `${i}: ${stage.start}-${stage.end}`,
            reason: `trace stage ${i} is out of clock order: it runs from ${begins} s to ${ends} s, after ${previous} s and before ${next} s`,
            fix: "list the stages in clock order, each started after the one before is left",
          });
        const tracer: IAutoMovieMotionHumanEffector | undefined =
          stage.effector ?? effector;
        if (tracer === undefined)
          return refuseHumanMotion({
            kind: "parameter",
            axis: `stages[${i}].effector`,
            value: "trace",
            reason: `trace stage ${i} names no point that traces, and no goal stage before it names one`,
            fix: "name the effector on the trace stage, or bring the effector onto the path's start with a goal stage first",
          });
        const trace: ReturnType<typeof prepareHumanTraceTimed> = prepareHumanTraceTimed(
          context,
          {
            path: stage.path,
            frame: stage.frame,
            start: begins,
            end: ends,
            axis: `stages[${i}].end`,
            label: stage.end,
          },
        );
        if (trace.warnings !== undefined) warnings.push(...trace.warnings);
        if (!trace.success) return trace;
        const traced: IHumanTraceTimed = trace.value;
        uses.push(...traced.uses);
        if (traced.size.use !== undefined) variations.push(traced.size.use);
        const first: IAutoMovieVector3 = traced.local(begins);
        const spans: readonly IHumanTracePathSpan[] =
          prepareHumanTraceSurfaceSpans(traced)(begins, ends);
        const align: IAutoMovieMotionHumanEffectorGoal["align"] =
          stage.align ??
          (stage.effector === undefined && prior?.type === "goal"
            ? (prior.goal.align ??
              (prior.goal.target.type === "site" ? "contact" : "frame"))
            : "frame");
        // The effector held on the path's first point the way a goal holds
        // it, then carried rigidly along the path in the frame: the path lies
        // in the frame, so every point of it turns the effector as the first
        // point does, and the goal's point and bend move by the path's step.
        const opened: ReturnType<typeof prepareGoal> = prepareGoal({
          side,
          goal: {
            effector: tracer,
            align,
            target: {
              type: "offset",
              of: stage.frame,
              transform: {
                position: first,
                rotation: AutoMovieEngineQuaternion.identity(),
              },
            },
            ...(stage.contact === undefined ? {} : { freedom: stage.contact }),
          },
          shape,
          opening: begins,
          contact: begins,
          back: 0,
          uses,
          variations,
        });
        if (!opened.success) return opened;
        const onset: HumanReachTrajectoryRead = opened.value;
        // A path traced on a performer or on a prop that moves on its own
        // rides that frame at every second, as the onset's goal does.
        const live: boolean = humanReachTrajectoryTracked(
          context,
          stage.frame,
        );
        const framed: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(
          context,
          stage.frame,
        );
        const openedFrame: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> | undefined = live
          ? undefined
          : framed().atResult(begins);
        warnings.push(...(openedFrame?.warnings ?? []));
        if (openedFrame !== undefined && !openedFrame.success) return openedFrame;
        const frozen: IAutoMovieRigidTransform | undefined = openedFrame?.value;
        const hold: IHumanReachTrajectoryHold = {
          start: begins,
          end: ends,
          read: (
            now: IAutoMovieMotionHumanPosture,
            t: number,
          ): IAutoMovieHumanLimbGoal => {
            const goal: IAutoMovieHumanLimbGoal = onset(now, t);
            const frame: IAutoMovieRigidTransform =
              frozen ?? framed((): IAutoMovieMotionHumanPosture => now).at(t);
            const shift: IAutoMovieVector3 =
              AutoMovieEngineQuaternion.rotateVector(
                frame.rotation,
                AutoMovieEngineVector3.subtract(traced.local(t), first),
              );
            return {
              ...goal,
              point: AutoMovieEngineVector3.add(goal.point, shift),
              bend: AutoMovieEngineVector3.add(goal.bend, shift),
            };
          },
        };
        return {
          ...left,
          previous: ends,
          effector: tracer,
          holds: [...holds, hold],
          rests: [...left.rests, ...readHumanTraceSurfaceStops(spans, begins, ends)],
          contacts:
            stage.contact === undefined
              ? left.contacts
              : [
                  ...left.contacts,
                  ...prepareHumanTraceContacts(
                    stage.frame,
                    endBone(limb === "arm", side === "left"),
                  )(spans, phases.end),
                ],
          traces: [
            ...left.traces,
            {
              index: i,
              frame: stage.frame,
              effector: tracer,
              start: begins,
              end: ends,
              points: humanTraceExtremes(traced),
              count: traced.points.length,
            },
          ],
        };
      }
      if (stage.type !== "goal") return left;
      const reachTime: number = phases.time(stage.start);
      const leaveTime: number =
        stage.end === undefined
          ? last && back === undefined
            ? phases.end
            : reachTime
          : phases.time(stage.end);
      const next: number = last
        ? (back ?? phases.end)
        : phases.time(props.stages[i + 1]!.start);
      // Each stage is reached after the one before is left, and left before
      // the next is reached or the limb is back; a last stage the limb stays
      // on holds to the action's end.
      // A trace may open the instant this goal is reached (`trace` stage).
      const joined: boolean =
        !last && props.stages[i + 1]!.type === "trace" && leaveTime === next;
      // A held item's first zero-length key can record the hand as entered.
      // It cannot introduce an instantaneous change of wrist pose.
      const enteredKey: boolean =
        i === 0 &&
        reachTime === start &&
        leaveTime === start &&
        stage.goal.effector.type === "held" &&
        (stage.goal.setback ?? 0) === 0 &&
        entryRotation !== undefined;
      const ordered: boolean =
        (previous < reachTime || enteredKey) &&
        reachTime <= leaveTime &&
        (leaveTime < next || joined || (last && back === undefined));
      if (!ordered)
        return refuseHumanMotion({
          kind: "parameter",
          axis: "stages",
          value: `${i}: ${stage.start}${stage.end === undefined ? "" : `-${stage.end}`}`,
          reason: `stage ${i} is out of clock order: it is reached at ${reachTime} s and left at ${leaveTime} s, after ${previous} s and before ${next} s`,
          fix: "list the stages in clock order, each reached after the one before is left",
        });
      const goal: Omit<IHumanReachTrajectoryGoal, "bend" | "back"> = {
        side,
        goal: stage.goal,
        shape,
        opening: reachTime,
        contact: reachTime,
        uses,
        variations,
      };
      const setback: number = stage.goal.setback ?? 0;
      const aimedFrom: number =
        reachTime - Math.min(straight(setback), (reachTime - previous) / 2);
      const approach: ReturnType<typeof prepareGoal> | undefined = setback > 0
        ? prepareGoal({ ...goal, back: setback })
        : undefined;
      if (approach !== undefined && !approach.success) return approach;
      const approached: readonly IHumanReachTrajectoryHold[] = approach === undefined
        ? holds
        : [...holds, { start: aimedFrom, end: aimedFrom, read: approach.value }];
      // The aimed move into the goal and its endpoint vary with the
      // performer, judged from where the trajectory stands before it on the
      // entry posture; the goal itself was judged on its nominal place.
      const planned: ReturnType<typeof prepareGoal> = prepareGoal({ ...goal, back: 0 });
      if (!planned.success) return planned;
      const nominal: HumanReachTrajectoryRead = planned.value;
      const held: IHumanReachTrajectoryHold | undefined = approached.at(-1);
      const preceding: IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> | undefined = held === undefined
        ? undefined
        : readHumanValidation(context, (): IAutoMovieVector3 => held.read(posture, held.end).point, held.end);
      if (preceding !== undefined && !preceding.success) return preceding;
      const before: IAutoMovieVector3 = preceding?.value ?? entry;
      const reached: IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> = readHumanValidation(
        context, (): IAutoMovieHumanLimbGoal => nominal(posture, reachTime), reachTime,
      );
      if (!reached.success) return reached;
      const reachedGoal: IAutoMovieHumanLimbGoal = reached.value;
      const arrival: IAutoMovieVector3 = reachedGoal.point;
      if (enteredKey && entryRotation !== undefined) {
        const gap: number = AutoMovieEngineVector3.distance(entry, arrival);
        const turns: boolean =
          reachedGoal.rotation !== undefined &&
          AutoMovieEngineQuaternion.angle(entryRotation, reachedGoal.rotation) *
            (180 / Math.PI) > AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE;
        if (gap > AutoMovieEngineFilmTolerance.REFINEMENT || turns)
          return refuseHumanMotion({
            kind: "parameter",
            axis: "stages",
            value: `${i}: ${stage.start}`,
            reason: "the first held key at the action start changes the entered wrist pose",
            fix: "use the entered pose for this key or schedule time to reach it",
          });
      }
      const located: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =
        prepareHumanFrame(context, stage.goal.target)().atResult(reachTime);
      warnings.push(...(located.warnings ?? []));
      if (!located.success) return located;
      const rotation: IAutoMovieQuaternion = located.value.rotation;
      // A touch is met exactly at its instant: its endpoint draws no scatter,
      // and the arm planner meets the site there to the touch's precision
      // (`IAutoMovieHumanLimbGoal.touch`), so two hands meeting at one shared
      // contact meet each other, not each its own region of it.
      const touch: boolean = stage.touch === true;
      if (stage.fixedWrist === true) {
        if (
          !touch ||
          stage.goal.effector.type !== "hand" ||
          stage.goal.freedom?.type !== "fixed"
        )
          return refuseHumanMotion({
            kind: "parameter",
            axis: `stages[${i}].fixedWrist`,
            value: true,
            reason: "an assigned wrist pose requires a fixed hand touch",
            fix: "give the hand touch fixed freedom",
          });
        (fixedWristKeys ??= new Set()).add(reachTime);
      }
      if (touch) {
        (contactKeys ??= new Set()).add(reachTime);
        if (stage.goal.effector.type === "hand") contactKeys.add(leaveTime);
      }
      if (touch)
        uses.push(
          AutoMovieMotionHumanDefaults.value(context, { key: "contact.touch" })
            .use,
        );
      const scattered: ReturnType<typeof humanReachVariationScatter> | undefined = touch
        ? undefined
        : humanReachVariationScatter(context, {
            goal: stage.goal,
            rotation,
            from: before,
            to: arrival,
            channel: `${side}/${i}`,
          });
      if (scattered?.warnings !== undefined) warnings.push(...scattered.warnings);
      if (scattered?.success === false) return scattered;
      if (scattered !== undefined) variations.push(...scattered.value.variations);
      const shift: IAutoMovieVector3 = scattered?.value.offset ?? { x: 0, y: 0, z: 0 };
      const aimed: ReturnType<typeof prepareHumanReachVariationAimed> =
        prepareHumanReachVariationAimed(context, {
          goal: stage.goal,
          rotation,
          from: before,
          to: arrival,
          start: held === undefined ? start : held.end,
          end: reachTime,
        });
      if (aimed.warnings !== undefined) warnings.push(...aimed.warnings);
      if (!aimed.success) return aimed;
      uses.push(...aimed.value.uses);
      variations.push(...aimed.value.variations);
      const progress: (ratio: number) => number = aimed.value.progress;
      const hold: IHumanReachTrajectoryHold = {
        start: reachTime,
        end: leaveTime,
        read: touch
          ? (
              now: IAutoMovieMotionHumanPosture,
              t: number,
            ): IAutoMovieHumanLimbGoal => {
              const placed: IAutoMovieHumanLimbGoal = nominal(now, t);
              return t === reachTime ? { ...placed, touch: true } : placed;
            }
          : (
              now: IAutoMovieMotionHumanPosture,
              t: number,
            ): IAutoMovieHumanLimbGoal => {
              const placed: IAutoMovieHumanLimbGoal = nominal(now, t);
              return {
                ...placed,
                point: AutoMovieEngineVector3.add(placed.point, shift),
                bend: AutoMovieEngineVector3.add(placed.bend, shift),
              };
            },
        progress,
      };
      const retreat: number = stage.goal.retreat ?? 0;
      const clearTime: number =
        leaveTime + Math.min(straight(retreat), (next - leaveTime) / 2);
      const retreats: boolean = retreat > 0 && leaveTime < next;
      const withdraw: ReturnType<typeof prepareGoal> | undefined = retreats
        ? prepareGoal({ ...goal, back: retreat })
        : undefined;
      if (withdraw !== undefined && !withdraw.success) return withdraw;
      return {
        ...left,
        previous: retreats ? clearTime : leaveTime,
        effector: stage.goal.effector,
        holds: [
          ...approached,
          hold,
          ...(withdraw !== undefined
            ? [
                {
                  start: clearTime,
                  end: clearTime,
                  read: withdraw.value,
                },
              ]
            : []),
        ],
      };
    },
    {
      previous: start,
      effector: undefined,
      holds: [],
      events: [],
      contacts: [],
      traces: [],
      rests: [],
    },
  );
  const metadata = warnings.length === 0 ? {} : { warnings };
  if ("success" in staged) return { ...staged, ...metadata };
  const { holds, events, contacts, traces, rests }: IStageLeft = staged;
  const first: IHumanReachTrajectoryHold = holds[0]!;
  const value: ITrajectory = {
    read: prepareHumanReachTrajectory(holds),
    start,
    ready: first.start,
    // Each stage is reached and left at rest, so its ends are stops.
    keys: [
      ...new Set([
        ...holds.flatMap(({ start, end }: IHumanReachTrajectoryHold): number[] => [
          start,
          end,
        ]),
        ...rests,
      ]),
    ]
      .sort((a: number, b: number): number => a - b)
      .map((time: number): ITrajectoryKey => ({ time, type: "stop" })),
    followsPath: rests.length !== 0,
    ...(contactKeys === undefined ? {} : { contactKeys }),
    ...(fixedWristKeys === undefined ? {} : { fixedWristKeys }),
    relax: back === undefined ? phases.end : holds[holds.length - 1]!.end,
    ...(back === undefined ? {} : { end: back }),
    ...(first.progress === undefined ? {} : { rise: first.progress }),
    events,
    contacts,
    traces,
  };
  return { success: true, value, ...metadata };
}
