import { mapPreparedHumanPlan } from "../../action-preparation/mapPreparedHumanPlan";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanOperateInsert,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import { prepareHumanArmTargetFromWrist } from "../../arm-placement/prepareHumanArmTargetFromWrist";
import { humanArmCarryCarried } from "../../arm-trajectory/humanArmCarryCarried";
import { HUMAN_TIMING_PAUSES } from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import { prepareHumanTimingAimed } from "../../authored-motion-timing/prepareHumanTimingAimed";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { humanFrameForward } from "../../floor-support/crawl/humanFrameForward";
import { prepareHumanGraspHand } from "../../grasp-target/prepareHumanGraspHand";
import { prepareHumanHandSurface } from "../../hand-kinematics/prepareHumanHandSurface";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { composeMotionHumanAction } from "../../phase-clock/composeMotionHumanAction";
import { motionClockPhrase } from "../../staged-motion/partner-sequences/motionClockPhrase";
import { prepareGrip as operateInsertPrepareGrip } from "../../striking-held/operate-insert/prepareGrip";
import type { IRun as IOperateLongInsertStaffRun } from "./operate-long-insert-staff/IRun";
import { prepareGrips as operateLongInsertStepPrepareGrips } from "./operate-long-insert-step/prepareGrips";
import { standing as operateLongInsertStepStanding } from "./operate-long-insert-step/standing";
import type { IResult as IOperateLongInsertTrajectoryResult } from "./operate-long-insert-trajectory/IResult";
import type { IState as IOperateLongInsertTrajectoryState } from "./operate-long-insert-trajectory/IState";
import { BREADTH as OPERATE_LONG_INSERT_BREADTH } from "./operate-long-insert/BREADTH";
import type { IPlanned } from "./operate-long-insert/IPlanned";
import type { IProps as IOperateLongInsertProps } from "./operate-long-insert/IProps";
import type { ITimed } from "./operate-long-insert/ITimed";
import type { IWindow as IOperateLongInsertWindow } from "./operate-long-insert/IWindow";
import { operateLongInsertStaff } from "./operateLongInsertStaff";
import { operateLongInsertStep } from "./operateLongInsertStep";
import { operateLongInsertTrajectory } from "./operateLongInsertTrajectory";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A staff driven down a bore deeper than one grip reaches, `operate`'s
 * long-insert mode: a sponge or a rammer down a gun's bore, as a gun crew's No.
 * 1 slides his hands along the staff and steps in toward the muzzle.
 *
 * The trajectory is `operateLongInsertTrajectory`'s: the carrying hand presents the
 * working point at the mouth, then cycles drive the staff in with both hands,
 * slide the steadying hand and then the carrying hand back along the staff, and
 * step the body along the bore's line where the stance runs out; withdrawn, the
 * same cycles draw it out and the carrying hand returns to the place it took
 * the staff by. Both hands keep their attitude on the staff's line throughout,
 * so each moves only along the bore's axis: the carrying hand's from the
 * insertion's own grip at the presentation (`operateInsert`), the steadying
 * hand's a power grip on the line from its shoulder's side (`humanGraspHand`).
 * The staff is carried by the hand that held it at entry the whole time; as
 * that hand slides along it the staff moves in the hand by the same amount (the
 * grip's in-hand motion, `IAutoMovieMotionHumanContactWindow.inHand`), so it
 * stays still in the world while the other hand steadies it. Each step is the
 * walk law's own plan from the stance it leaves, spliced in with the arms
 * overlaid.
 *
 * A stroke runs at `pace`, a slide in the aimed movement time over its length
 * (McIntosh et al. 2018), a step for its walk. Refused: a staff with no
 * grippable run along its line, a long insertion left in the bore (it would
 * leave the carrying hand off its grip), and whatever the trajectory refuses.
 * Parameter context: The operation's context, its mechanism's depth resolved.
 * Parameter props: The hand, the held staff, the socket and the timing.
 * Returns: The plan.
 * As stated.
 */
export function operateLongInsert(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>,
  props: IOperateLongInsertProps,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const mechanism: IAutoMovieMotionHumanOperateInsert.IMechanism =
    props.mechanism;
  if (mechanism.withdraw !== true)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "mechanism.withdraw",
      value: false,
      feasible: null,
      reason:
        "a staff driven deeper than one grip reaches is regripped along its length, and left in the bore it would leave the carrying hand off the grip it took",
      fix: "draw it back out (withdraw), or insert no deeper than the grip reaches",
    }, context.offset);
  const A: AutoMovieHumanSide = props.side;
  const B: AutoMovieHumanSide = A === "left" ? "right" : "left";
  const tool: IAutoMovieMotionHumanStrikingHeld.ITool = props.tool;
  const n: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    props.socket.normal,
  );
  const inward: IAutoMovieVector3 = AutoMovieEngineVector3.scale(n, -1);
  function at(depth: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      props.socket.point,
      AutoMovieEngineVector3.scale(n, depth),
    );
  }
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(
    context.entry.pose,
  );
  const yaw: number = context.entry.posture.yaw;
  const level: IAutoMovieVector3 = { x: inward.x, y: 0, z: inward.z };
  const toward: IAutoMovieVector3 =
    AutoMovieEngineVector3.length(level) > 1e-6
      ? AutoMovieEngineVector3.normalize(level)
      : humanFrameForward(yaw);
  const breadth: number = OPERATE_LONG_INSERT_BREADTH * body.measure.hand;
  const shaft: ReturnType<typeof operateLongInsertStaff> = operateLongInsertStaff(
    context,
    mechanism,
    context.offset,
  );
  if (!shaft.success) return shaft;
  const run: IOperateLongInsertStaffRun = shaft.value;
  // The hands' attitudes on the staff's line: the carrying hand's at the
  // presentation, the steadying hand's a power grip from its side (its
  // approach, square to the bore's line from its shoulder, is the same
  // wherever along the line it holds).
  const presented: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanStrikingHeld.IHandFrame>> =
    readHumanValidation(context, () => operateInsertPrepareGrip(context, mechanism, tool, props.socket)(
      context.entry.posture,
      0,
    ));
  if (!presented.success) return withContactWarnings(presented, shaft);
  const presentation: IAutoMovieMotionHumanStrikingHeld.IHandFrame = presented.value;
  const shoulderA: IAutoMovieVector3 =
    bones[
      A === "left"
        ? AutoMovieEngineBoneIndex.leftUpperArm
        : AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
  const shoulderB: IAutoMovieVector3 =
    bones[
      B === "left"
        ? AutoMovieEngineBoneIndex.leftUpperArm
        : AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
  const offB: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    at(0),
    shoulderB,
  );
  const approach: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(
      offB,
      AutoMovieEngineVector3.scale(n, AutoMovieEngineVector3.dot(offB, n)),
    ),
  );
  const turnB: IAutoMovieQuaternion = prepareHumanGraspHand(
    body,
    B,
  )({
    point: at(0),
    approach,
    axis: inward,
    width: run.width,
  }).rotation;
  // Each wrist lies a fixed offset behind its grip on the line, the grip's
  // own offset in the hand turned by the hand's fixed attitude; the arm's
  // reach bounds the wrist, so each grip reaches the line as from its
  // shoulder moved on by that offset.
  const gripA: IAutoMovieVector3 = humanHandPrepareOffset(
    body,
    A,
    "grip",
    "relaxed",
  )().point;
  const gripB: IAutoMovieVector3 = humanHandPrepareOffset(
    body,
    B,
    "grip",
    "relaxed",
  )().point;
  const traced: ReturnType<typeof operateLongInsertTrajectory> =
    operateLongInsertTrajectory({
      mouth: props.socket.point,
      normal: n,
      shoulders: {
        A: AutoMovieEngineVector3.add(
          shoulderA,
          AutoMovieEngineQuaternion.rotateVector(presentation.rotation, gripA),
        ),
        B: AutoMovieEngineVector3.add(
          shoulderB,
          AutoMovieEngineQuaternion.rotateVector(turnB, gripB),
        ),
      },
      step: toward,
      reach: props.reach * (body.measure.upperArm + body.measure.forearm),
      grip: tool.length,
      shaft: run,
      clear: breadth / 2,
      gap: breadth,
      depth: mechanism.depth!,
      withdraw: true,
    }, context.offset);
  if (!traced.success) return withContactWarnings(traced, shaft, presented);
  const trajectory: IOperateLongInsertTrajectoryResult = traced.value;
  // The phases' lengths: a stroke at the pace, a slide in its aimed time, a
  // step for its walk; the first stance, when it is not the entry's, is
  // stepped to before the hands present the staff. Each step's walk starts
  // from the entry for the first, then from the legs the walk before it ended
  // on (`operateLongInsertStep`).
  const opened: ReturnType<typeof operateLongInsertStep> | undefined =
    Math.abs(trajectory.presented.x) > 1e-6
      ? operateLongInsertStep(
          context,
          toward,
          0,
          trajectory.presented.x,
          undefined,
        )
      : undefined;
  if (opened?.success === false) return withContactWarnings(opened, shaft, presented, traced);
  const opening: IAutoMovieMotionHumanActionPlan | undefined = opened?.value;
  const warnings: IAutoMovieMotionError[] = [...(shaft.warnings ?? []), ...(presented.warnings ?? []), ...(traced.warnings ?? []), ...(opened?.warnings ?? [])];
  const openedAt: IAutoMovieMotionHumanPosture | undefined = opening?.posture(
    opening.end,
  );
  let ended: IAutoMovieMotionHumanPosture | undefined = openedAt;
  const aimed: ReturnType<typeof prepareHumanTimingAimed> =
    prepareHumanTimingAimed(props.width);
  // One record per segment: its walk and its length, and where its walk ends.
  const planned: IPlanned[] = [];
  for (const segment of trajectory.segments) {
    if (segment.kind !== "step") {
      planned.push({
        segment,
        length:
          segment.kind === "push" || segment.kind === "pull"
            ? Math.abs(segment.to.uA - segment.from.uA) / props.pace
            : aimed(
                segment.kind === "slideA"
                  ? Math.abs(segment.to.uA - segment.from.uA)
                  : Math.abs(segment.to.uB - segment.from.uB),
              ),
      });
      continue;
    }
    const step: ReturnType<typeof operateLongInsertStep> = operateLongInsertStep(
      context,
      toward,
      segment.from.x,
      segment.to.x,
      ended,
    );
    warnings.push(...(step.warnings ?? []));
    if (!step.success)
      return { ...step, value: opening ?? null, ...(warnings.length === 0 ? {} : { warnings }) };
    const walk: IAutoMovieMotionHumanActionPlan = step.value;
    ended = walk.posture(walk.end);
    planned.push({ segment, length: walk.end, walk, ended });
  }
  const held: IAutoMovieResolvedBone =
    bones[
      A === "left"
        ? AutoMovieEngineBoneIndex.leftHand
        : AutoMovieEngineBoneIndex.rightHand
    ]!;
  const entrySocket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    held.worldPosition,
    AutoMovieEngineQuaternion.rotateVector(held.worldRotation, gripA),
  );
  const reaching: number = aimed(
    AutoMovieEngineVector3.distance(entrySocket, presentation.point),
  );
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
    prepare: (opening?.end ?? 0) + reaching,
    delay: HUMAN_TIMING_PAUSES.brief,
    attack: planned.reduce(
      (sum: number, one: IPlanned): number => sum + one.length,
      0,
    ),
    hold: HUMAN_TIMING_PAUSES.brief,
    retract: reaching,
  }, context.offset);
  warnings.push(...(phrase.warnings ?? []));
  if (!phrase.success) return { ...phrase, value: opening ?? null, warnings };
  const clock: IAutoMovieMotionClock = phrase.value;
  const end: number = clock.end;
  // One record per segment, timed, with the differences its easing carries.
  const timed: ITimed[] = [];
  let cursor: number = clock.time("strokeStart");
  for (const one of planned) {
    const { from, to } = one.segment;
    timed.push({
      ...one,
      start: cursor,
      end: cursor + one.length,
      span: Math.max(one.length, 1e-9),
      from,
      dx: to.x - from.x,
      duA: to.uA - from.uA,
      duB: to.uB - from.uB,
      dslide: to.slide - from.slide,
    });
    cursor += one.length;
  }

  // The state at a time: the segment it lies in, eased between its ends. The
  // segments follow one another, so the segment is the last that has started.
  const started: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    timed.length,
    (index: number): number => timed[index]!.start,
  );
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function state(t: number): IOperateLongInsertTrajectoryState {
    const k: number = started(t) - 1;
    if (k < 0) return trajectory.presented;
    const one: ITimed = timed[k]!;
    if (t >= one.end) return one.segment.to;
    const u: number = share(Math.min(1, (t - one.start) / one.span));
    return {
      x: one.from.x + one.dx * u,
      uA: one.from.uA + one.duA * u,
      uB: one.from.uB + one.duB * u,
      slide: one.from.slide + one.dslide * u,
    };
  }

  // The base: standing at each stance, each step its walk, and the posture it
  // leaves the body standing in.
  const windows: IOperateLongInsertWindow[] = [
    ...(opening === undefined
      ? []
      : [
          {
            start: 0,
            end: opening.end,
            plan: opening,
            to: trajectory.presented.x,
            stood: operateLongInsertStepStanding(
              context.entry.posture,
              toward,
              trajectory.presented.x,
              openedAt,
            ),
          },
        ]),
    ...timed.flatMap((one: ITimed): IOperateLongInsertWindow[] =>
      one.walk === undefined
        ? []
        : [
            {
              start: one.start,
              end: one.start + one.walk.end,
              plan: one.walk,
              to: one.segment.to.x,
              stood: operateLongInsertStepStanding(
                context.entry.posture,
                toward,
                one.segment.to.x,
                one.ended,
              ),
            },
          ],
    ),
  ];
  // Standing before the first step ends: the entry's own.
  const entered: IAutoMovieMotionHumanPosture =
    operateLongInsertStepStanding(context.entry.posture, toward, 0, undefined);
  // Standing between the steps: where the last finished walk ended. The
  // windows follow one another, so it is the last that has ended.
  const firstAfter: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    windows.length,
    (index: number): number => windows[index]!.start,
  );
  const finished: ReturnType<
    typeof AutoMovieEngineKeyframeSearch.prepareFirstAfter
  > = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    windows.length,
    (index: number): number => windows[index]!.end,
  );
  function stood(t: number): IAutoMovieMotionHumanPosture {
    const done: IOperateLongInsertWindow | undefined =
      windows[finished(t) - 1];
    return { ...(done?.stood ?? entered) };
  }
  // The feet stand on the entry's supports between the steps, and on each
  // walk's own windows through it.
  function standing(
    enters: number,
    leaves: number,
  ): IAutoMovieMotionHumanContactWindow[] {
    return leaves > enters
      ? context.entry.supports.map(
          (
            s: IAutoMovieMotionHumanEntryState.ISupport,
          ): IAutoMovieMotionHumanContactWindow => ({
            ...s,
            start: enters / end,
            end: leaves / end,
          }),
        )
      : [];
  }
  const stands: IAutoMovieMotionHumanContactWindow[] = [];
  let open: number = 0;
  for (const w of windows) {
    stands.push(...standing(open, w.start));
    for (const c of w.plan.contacts)
      stands.push({
        ...c,
        start: (w.start + c.start * w.plan.end) / end,
        end: (w.start + c.end * w.plan.end) / end,
      });
    open = w.end;
  }
  stands.push(...standing(open, end));
  // The hands keep the grips they entered with through each step's walk.
  const gripping: IAutoMovieMotionHumanPosture["joints"] =
    operateLongInsertStepPrepareGrips()(context.entry.posture);
  function preparePosture(
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanActionPlan.Read {
    const readings = windows.map((window) => ({
      start: window.start,
      end: window.end,
      read: channels === undefined
        ? window.plan.posture
        : (window.plan.preparePosture?.(channels) ?? window.plan.posture),
    }));
    return (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
      const step: (typeof readings)[number] | undefined = readings[firstAfter(t) - 1];
      if (step !== undefined && t < step.end) {
        const walked: IAutoMovieMotionHumanPosture = step.read(
          t - step.start,
          projection,
          evaluation,
        );
        return { ...walked, joints: { ...walked.joints, ...gripping } };
      }
      return stood(t);
    };
  }
  const base: IAutoMovieMotionHumanActionPlan = {
    end,
    events: [],
    contacts: stands,
    posture: preparePosture(),
    preparePosture,
  };

  // The two arms, each translating along the axis with its fixed attitude.
  const ready: number = clock.time("ready");
  const relax: number = clock.time("relax");
  const weight: (t: number) => number = clock.envelope(
    ["start", "ready"],
    ["relax", "end"],
  );
  function arm(
    side: AutoMovieHumanSide,
    grip: IAutoMovieVector3,
    turn: IAutoMovieQuaternion,
    point: (t: number) => IAutoMovieVector3,
  ): IAutoMovieMotionHumanPrimitive {
    const hang: ReturnType<typeof AutoMovieMotionHumanBend.prepareHang> =
      AutoMovieMotionHumanBend.prepareHang(body, side);
    const rest: ReturnType<ReturnType<typeof prepareHumanArmAnglesAngles>> =
      prepareHumanArmAnglesAngles(side)(context.entry.pose);
    const wrist: ReturnType<typeof prepareHumanHandSurface> =
      prepareHumanHandSurface(grip, turn);
    const target: ReturnType<typeof prepareHumanArmTargetFromWrist> =
      prepareHumanArmTargetFromWrist(grip);
    return humanArmCarryCarried({
      body,
      side,
      start: 0,
      end,
      span: { start: 0, ready, relax, end },
      rest,
      // The hands carry the rigid staff, so a hand off its site moves the
      // insertion off its line by as much: the hand may land within half the
      // width the insertion is aimed at, the width its movement time reads.
      disc: props.width / 2,
      weight,
      goal: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieHumanLimbGoal => target(wrist(point(t)), hang(posture)),
    });
  }
  const carrying: IAutoMovieMotionHumanPrimitive = arm(
    A,
    gripA,
    presentation.rotation,
    (t: number): IAutoMovieVector3 =>
      AutoMovieEngineVector3.add(
        presentation.point,
        AutoMovieEngineVector3.scale(n, state(t).uA - trajectory.presented.uA),
      ),
  );
  const steadying: IAutoMovieMotionHumanPrimitive = arm(
    B,
    gripB,
    turnB,
    (t: number): IAutoMovieVector3 => at(state(t).uB),
  );
  // The steadying hand's bearing on the staff over a share of the act.
  function steadied(
    enters: number,
    leaves: number,
  ): IAutoMovieMotionHumanContactWindow {
    return {
      part: `${B}Hand`,
      kind: "grip",
      start: enters,
      end: leaves,
      support: { kind: "prop", subject: mechanism.prop, carries: false },
    };
  }
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base,
    clock,
    contact: "strokeEnd",
    primitives: [carrying, steadying],
  });
  warnings.push(...(composed.warnings ?? []));
  const metadata: Pick<typeof composed, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!composed.success) return { ...composed, ...metadata };
  // The carrying hand holds the staff throughout, the staff moving in it as
  // it slides; the steadying hand bears on it without carrying it wherever
  // it keeps its place on the staff, and lets go of it as it slides along.
  const along: IAutoMovieVector3 = tool.axis;
  const bears: IAutoMovieMotionHumanContactWindow[] = [];
  let since: number = ready;
  for (const one of timed) {
    if (one.segment.kind !== "slideB") continue;
    if (one.start > since) bears.push(steadied(since / end, one.start / end));
    since = one.end;
  }
  if (relax > since) bears.push(steadied(since / end, relax / end));
  const custody: readonly IAutoMovieMotionHumanContactWindow[] = [
    {
      part: `${A}Hand`,
      kind: "grip",
      start: 0,
      end: 1,
      support: { kind: "prop", subject: mechanism.prop },
      inHand: (ratio: number): IAutoMovieRigidTransform => ({
        position: AutoMovieEngineVector3.scale(along, state(ratio * end).slide),
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      }),
    },
    ...bears,
  ];
  return { ...composed, value: prepareCustody(composed.value), ...metadata };

  function prepareCustody(
    source: IAutoMovieMotionHumanActionPlan,
  ): IAutoMovieMotionHumanActionPlan {
    const { prepare, ...motion } = source;
    return {
      ...motion,
      hands: [A, B],
      contacts: [...source.contacts, ...custody],
      ...(prepare === undefined
        ? {}
        : { prepare: (): ReturnType<typeof mapPreparedHumanPlan> => mapPreparedHumanPlan(source, prepareCustody) }),
    };
  }
}
