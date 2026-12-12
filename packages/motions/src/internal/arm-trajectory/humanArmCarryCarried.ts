import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmCarry,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { prepareHumanArmPlayedWritten } from "../arm-contact-playback/prepareHumanArmPlayedWritten";
import { prepareHumanArmFollowFollower } from "../arm-contact/surface/prepareHumanArmFollowFollower";
import type { HumanArmJointTrajectoryReader } from "../arm-joint-tracks/HumanArmJointTrajectoryReader";
import type { IHumanArmJointTrajectoryInput } from "../arm-joint-tracks/IHumanArmJointTrajectoryInput";
import { prepareHumanArmJointTrajectory } from "../arm-joint-tracks/prepareHumanArmJointTrajectory";
import type { IHumanArmPlannedDecision } from "../arm-pose-planning/IHumanArmPlannedDecision";
import { humanArmPlannedPlanned } from "../arm-pose-planning/humanArmPlannedPlanned";
import { humanArmPlannedTogether } from "../arm-pose-planning/humanArmPlannedTogether";
import { prepareHeld as humanHandAttitudePrepareHeld } from "../body-kinematics/human-hand-attitude/prepareHeld";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanArmChainReader } from "./HumanArmChainReader";
import { motionHumanArmCarryHung } from "./motionHumanArmCarryHung";
import { prepareHumanArmCarryHungEntering } from "./prepareHumanArmCarryHungEntering";
import { prepareHumanArmCarryPace } from "./prepareHumanArmCarryPace";
import { prepareHumanArmCarrySpan } from "./prepareHumanArmCarrySpan";
import { prepareHumanArmChainContinued } from "./prepareHumanArmChainContinued";
import { prepareHumanArmJointCarry } from "./prepareHumanArmJointCarry";
import {
  prepareHumanArmSwingEntry,
} from "./swing/prepareHumanArmSwingEntry";

/*
 * An arm carried toward a goal: the joint-space carry between held angles
 * (`AutoMovieMotionHumanArmAngles`) and a goal, and the primitive that writes
 * an arm, planned over its action (`AutoMovieMotionHumanArmPlanned`) or
 * carried, the members `AutoMovieMotionHumanArm` names.
 */

/**
 * An arm carried toward a goal by a weight: the arm's whole action planned
 * once as one trajectory with the other arms of its group
 * (`humanArmPlannedPlanned`), read off the posture so far the
 * composer gives, over the span the caller states in its clock's instants, or
 * the span its weight states (`motionHumanArmStated`).
 * Without a span the arm keeps the deprecated joint-space carry (`carry`),
 * each law's until it states its span. A planned arm that follows a person
 * (`ICarry.tracked`) is the plan with a bounded correction toward the goal
 * read at each second of the hold
 * (`humanArmFollowFollower`).
 * Parameter props: The carry.
 * Parameter preplay: The solve on a prefix already prepared by the caller.
 * Parameter retain: Receive the solved path when the staged arm binds it.
 * Returns: The primitive, on the arm's channel.
 * When a planned arm has no trajectory that meets its
 * constraints, when its action is composed.
 */
export function humanArmCarryCarried(
  props: IAutoMovieMotionHumanArmCarry.ICarry,
  decision?: IHumanArmPlannedDecision,
  prepareGoal?: (
    base: IAutoMovieMotionHumanActionPlan,
  ) => IAutoMovieMotionHumanArmCarry.ICarry["goal"],
  preplay?: (
    carry: IAutoMovieMotionHumanArmCarry.ICarry,
  ) => IAutoMovieMotionHumanArmTrajectory.Played,
  retain?: (played: IAutoMovieMotionHumanArmTrajectory.Played) => void,
): IAutoMovieMotionHumanPrimitive {
  const left: boolean = props.side === "left";
  const limb: "leftArm" | "rightArm" = left ? "leftArm" : "rightArm";
  const handBone: "leftHand" | "rightHand" = left ? "leftHand" : "rightHand";
  const handPlace: number = AutoMovieEngineBoneIndex[handBone];
  const requested: readonly AutoMovieHumanoidBone[] = [handBone];
  const span: IAutoMovieMotionHumanArmPlanned.ISpan | undefined = props.span;
  const sides: readonly AutoMovieHumanSide[] = [props.side];
  const held: IHumanArmJointTrajectoryInput["held"] = left
    ? { left: props.rest }
    : { right: props.rest };
  const written: ReturnType<typeof prepareHumanArmPlayedWritten> =
    prepareHumanArmPlayedWritten(props.side);
  const entering: ReturnType<typeof prepareHumanArmCarryHungEntering> =
    prepareHumanArmCarryHungEntering(props);
  const jointCarry: ReturnType<typeof prepareHumanArmJointCarry> =
    prepareHumanArmJointCarry(props.body);
  // The hand held to an attitude, only where the carry states one.
  const heldOnPlan:
    | ReturnType<typeof humanHandAttitudePrepareHeld>
    | undefined =
    props.attitude === undefined
      ? undefined
      : humanHandAttitudePrepareHeld(props.body, props.side, true);
  const heldOffPlan:
    | ReturnType<typeof humanHandAttitudePrepareHeld>
    | undefined =
    props.attitude === undefined
      ? undefined
      : humanHandAttitudePrepareHeld(props.body, props.side);
  const resolveHand: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(props.body, requested);
  const handBones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    props.body,
    requested,
  );

  // The arm's whole action, solved once over its span, with the other
  // arms of its group, at its place among them.
  const group: IAutoMovieMotionHumanArmPlanned.ITogether =
    props.beside ?? props.together ?? humanArmPlannedTogether();
  const armPlan: IAutoMovieMotionHumanPrimitive.IArmPlan | undefined =
    preplay !== undefined ||
    (span === undefined && props.beside === undefined && props.together === undefined)
      ? undefined
      : {
          group,
          member: group.nextMember(),
          carry: props,
          ...(span === undefined
            ? {}
            : {
                stage: {
                  solve,
                  bind:
                    retain === undefined
                      ? preparePrimitive
                      : (played): IAutoMovieMotionHumanPrimitive => {
                          retain(played);
                          return preparePrimitive(played);
                        },
                },
              }),
        };

  // A group planned beside solves each member alone, in turn, on the shared
  // base with the members before it moving as planned (`besides`,
  // `IAutoMovieMotionHumanArmCarry.beside`): two problems of one arm's
  // nine coordinates, where one problem of both arms' eighteen costs
  // several times as much (measured on a six-second stretch: 95 s of a
  // 146 s spec in the joint problem's optimiser).
  // Each member leaves and regains the arm hanging as the body around it
  // lets it hang there (`hung`), the arm its writes hold off the plan.
  function solve(
    prefix: IAutoMovieMotionHumanPrimitive.Reader,
    members: readonly IAutoMovieMotionHumanArmCarry.ICarry[],
  ): ArmGroupResult {
    const before: IAutoMovieMotionHumanActionPlan.Read =
      (t, projection, evaluation) => prefix(
        t,
        undefined,
        projection,
        evaluation,
      );
    return props.beside === undefined
      ? humanArmPlannedPlanned(
          props.body,
          // One problem over every member's span, each arm on its own hold.
          prepareHumanArmCarrySpan(members)(span!),
          members.map(
            (
              member: IAutoMovieMotionHumanArmCarry.ICarry,
            ): IAutoMovieMotionHumanArmCarry.ICarry =>
              motionHumanArmCarryHung(
                member,
                prepareHumanArmCarrySpan([member])(span!),
                before,
              ),
          ),
          before,
          group,
          prepareHumanArmCarryPace(members),
          undefined,
          decision,
        )
      : besides(before, members);
  }
  // Each member beside the others is planned alone, in the order its hand
  // reaches its goal (ties by side), on the posture so far with every
  // member planned before it moving as its plan has it: the other arm is
  // where it is at each instant, not where it rested, so two hands whose
  // goals lie close cannot pass through each other.
  function besides(
    before: IAutoMovieMotionHumanActionPlan.Read,
    members: readonly IAutoMovieMotionHumanArmCarry.ICarry[],
  ): ArmGroupResult {
    const solved: IAutoMovieMotionHumanArmTrajectory.Played[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    let shown: IAutoMovieMotionHumanActionPlan.Read = before;
    for (const { member, at, own } of members
      .map(
        (member: IAutoMovieMotionHumanArmCarry.ICarry, at: number): IMember => ({
          member,
          at,
          // A member's own span, or the action's where it states none.
          own: member.span === undefined ? span! : member.span,
        }),
      )
      .sort(
        (a: IMember, b: IMember): number =>
          a.own.ready - b.own.ready ||
          (a.member.side === "left" ? 0 : 1) -
            (b.member.side === "left" ? 0 : 1),
      )) {
      const result: ReturnType<typeof humanArmPlannedPlanned> = humanArmPlannedPlanned(
        member.body,
        own,
        [motionHumanArmCarryHung(member, own, shown)],
        shown,
        group,
        prepareHumanArmCarryPace([member]),
        undefined,
        decision,
      );
      if (!result.success)
        return withContactWarnings({ ...result, value: solved.length === 0 ? null : solved }, { warnings });
      if (result.warnings !== undefined) warnings.push(...result.warnings);
      const played: IAutoMovieMotionHumanArmTrajectory.Played = result.value[0]!;
      solved[at] = played;
      shown = prepareShown(shown, member.side, own, played);
    }
    return withContactWarnings({ success: true, value: solved }, { warnings });
  }
  function goaled(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    projector?: IAutoMovieMotionHumanPosture.Projection | undefined,
    readGoal: IAutoMovieMotionHumanArmCarry.ICarry["goal"] = props.goal,
  ): IAutoMovieMotionHumanPosture {
    const goal: IAutoMovieHumanLimbGoal = readGoal(posture, t, projector);
    return {
      ...posture,
      limbs: left
        ? { ...posture.limbs, leftArm: goal }
        : { ...posture.limbs, rightArm: goal },
    };
  }
  // The carry's inputs at a time: the goaled posture so far, along the
  // arm's trajectory where it has no span, from its rest by its weight.
  function input(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    projector?: IAutoMovieMotionHumanPosture.Projection | undefined,
    chain?: HumanArmChainReader,
    readGoal?: IAutoMovieMotionHumanArmCarry.ICarry["goal"],
  ): IHumanArmJointTrajectoryInput {
    const weight: number = props.weight(t);
    const aimed: IAutoMovieMotionHumanPosture = goaled(
      posture,
      t,
      projector,
      readGoal,
    );
    return {
      posture: chain !== undefined && weight > 0 ? chain(t, aimed) : aimed,
      sides,
      held,
      weight,
    };
  }
  // Where the plan is the whole write: past its start, up to its end, or on
  // where the hand stays on its site.
  const readsFrom: number =
    span !== undefined &&
    props.tracked !== true &&
    props.attitude === undefined
      ? span.start
      : Infinity;
  const planEnd: number =
    span === undefined || span.relax >= span.end ? Infinity : span.end;
  const windows: Omit<
    IAutoMovieMotionHumanPrimitive,
    "prepare" | "ready" | "write"
  > = {
    channels: [limb],
    // A planned arm plays its hand's fingers as its plan carries them
    // (`AutoMovieMotionHumanArmPlayed`), over the hand's own primitive.
    ...(span === undefined ? {} : { plays: [handBone] }),
    // An arm that follows a person reads that person live (`follower`).
    ...(span !== undefined && props.tracked === true ? { follows: true } : {}),
    reads:
      readsFrom === Infinity
        ? HUMAN_CHANNEL_ORDER
        : {
            type: "sampled",
            options: [[], HUMAN_CHANNEL_ORDER],
            select: (t: number): number =>
              t > readsFrom && t <= planEnd ? 0 : 1,
          },
    start: props.start,
    end: props.end,
  };
  const hasHangingWindow: boolean =
    span === undefined || props.start < span.start || props.end > planEnd;
  const hanging = hasHangingWindow
    ? prepareHumanArmSwingEntry(props.body, sides)
    : undefined;
  return preparePrimitive(preplay?.(props));

  function preparePrimitive(
    played?: IAutoMovieMotionHumanArmTrajectory.Played,
  ): IAutoMovieMotionHumanPrimitive {
    const choice = played?.choice;
    const readGoal: IAutoMovieMotionHumanArmCarry.ICarry["goal"] =
      choice === undefined
        ? props.goal
        : (props.prepareChosenGoal?.(choice) ?? props.goal);
    return {
      ...windows,
      ...(choice === undefined || !("write" in choice)
        ? {}
        : { armChoice: choice }),
      // Plan the group on the posture before its first member writes.
      ...(armPlan === undefined || played !== undefined ? {} : { armPlan }),
      ready: (
        before: IAutoMovieMotionHumanPrimitive.Reader,
        base: IAutoMovieMotionHumanActionPlan,
      ): ReturnType<typeof prepareReady> => prepareReady(
        before,
        played,
        prepareGoal?.(base) ?? readGoal,
      ),
      write: prepareWriter(played, readGoal),
    };
  }

  type Follow = (t: number) => IAutoMovieMotionHumanArmClearance.IArm;

  function prepareReady(
    before: IAutoMovieMotionHumanPrimitive.Reader,
    played: IAutoMovieMotionHumanArmTrajectory.Played | undefined,
    readGoal: IAutoMovieMotionHumanArmCarry.ICarry["goal"],
  ): IAutoMovieResult<IAutoMovieMotionHumanPrimitive, IAutoMovieMotionError, null> {
    const swing: ReturnType<NonNullable<typeof hanging>["bind"]> | undefined =
      hanging?.bind(entering(before(props.start)));
    const prepared: ReturnType<typeof prepareHumanArmChainContinued> | undefined =
      span === undefined
        ? prepareHumanArmChainContinued(
            props.body,
            props.end,
            (t: number): IAutoMovieMotionHumanPosture =>
              goaled(before(t), t, undefined, readGoal),
            sides,
          )
        : undefined;
    if (prepared?.success === false) return prepared;
    const chain: HumanArmChainReader | undefined = prepared?.value;
    const follow: Follow | undefined =
      span !== undefined && played !== undefined && props.tracked === true
        ? prepareHumanArmFollowFollower(
            props.body,
            { ...props, goal: readGoal },
            span,
            played,
            before,
          )
        : undefined;
    // The stretches the display reads the carry on, outside the plan's span.
    const stretches: Parameters<typeof prepareHumanArmJointTrajectory>[1] = (
      span === undefined
        ? [{ start: props.start, end: props.end }]
        : [
            { start: props.start, end: Math.min(props.end, span.start) },
            ...(span.relax >= span.end
              ? []
              : [{ start: Math.max(props.start, span.end), end: props.end }]),
          ]
    ).filter(({ start, end }): boolean => end > start);
    const trajectory: HumanArmJointTrajectoryReader | undefined =
      stretches.length === 0
        ? undefined
        : prepareHumanArmJointTrajectory(
            props.body,
            stretches,
            (t: number): IHumanArmJointTrajectoryInput =>
              input(before(t), t, undefined, chain, readGoal),
          );
    const value: IAutoMovieMotionHumanPrimitive = {
      ...windows,
      write: prepareWriter(played, readGoal, chain, follow, swing, trajectory),
    };
    return withContactWarnings({ success: true, value }, prepared);
  }

  function prepareWriter(
    played: IAutoMovieMotionHumanArmTrajectory.Played | undefined,
    readGoal: IAutoMovieMotionHumanArmCarry.ICarry["goal"],
    chain?: HumanArmChainReader,
    follow?: Follow,
    swing?: ReturnType<NonNullable<typeof hanging>["bind"]>,
    trajectory?: HumanArmJointTrajectoryReader,
  ): IAutoMovieMotionHumanPrimitive["write"] {
    return (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      before?: (t: number) => IAutoMovieMotionHumanPosture,
      projection?: IAutoMovieMotionHumanPosture.Projection | undefined,
    ): IAutoMovieMotionHumanPosture => {
      const weight: number = props.weight(t);
      let out: IAutoMovieMotionHumanPosture;
      // The plan holds over its span, and on past its end where the hand
      // stays on its site to the end (`ISpan.relax` at `end`), as nothing
      // returns it. An arm that follows a person is the plan with a bounded
      // correction toward the goal read at each time of the hold.
      const so: (t: number) => IAutoMovieMotionHumanPosture =
        before ?? ((): IAutoMovieMotionHumanPosture => posture);
      // The planned arm at an instant, its hand's fingers as the plan
      // plays them there (`prepareHumanArmPlayedWritten`). A followed arm
      // before the performance is placed shows its plan.
      function placed(time: number): IAutoMovieMotionHumanPosture {
        if (played === undefined)
          throw new Error("A planned arm is prepared before its span is read");
        const arm: IAutoMovieMotionHumanArmTrajectory.IPlayed =
          played(time);
        return written(
          posture,
          follow === undefined ? arm : follow(time),
          arm.digits,
        );
      }
      // The planned trajectory holds through its span's last instant: a return
      // ends on its `back` there, and the rest-to-goal blend outside the
      // span, whose weight has fallen to none at that instant, would show
      // the rest instead. It holds from its first instant too, its rest,
      // the arm the display shows as the trajectory takes over: the blend there
      // would show the goal's own fit where the trajectory starts on its hold,
      // another elbow for the same hand.
      const onPlan: boolean =
        span !== undefined && t >= span.start && t <= planEnd;
      if (onPlan) out = placed(t);
      else {
        const carried: IHumanArmJointTrajectoryInput = input(
          posture,
          t,
          projection,
          chain,
          readGoal,
        );
        out =
          trajectory === undefined
            ? jointCarry(carried.posture, carried.held, carried.weight)
            : trajectory(t, carried.posture, carried.weight);
      }
      // Off its plan at weight 0 the arm hangs at its rest, which the legs
      // and trunk the action moves may come into: it is let out as any
      // hanging arm is (`HumanArmSwing.of`), the same arm a planned span
      // leaves and regains (`hung`).
      if (!onPlan && weight <= 0 && hanging !== undefined)
        out = swing === undefined
          ? hanging.read(out, entering(so(props.start)))
          : swing(out);
      if (props.attitude === undefined || weight <= 0 || weight >= 1)
        return out;

      // The hand held to its attitude on the arm as written
      // (`HumanHandAttitude`), between the hands its two ends show: weight 1
      // writes a planned arm's own hand, so its end is the plan's at the
      // hold's nearer edge, carried on the trunk now; the goal's fit else.
      // A planned forearm keeps the twist its contact trajectory admitted.
      // Wrist attitude can then track only within the wrist's own range.
      function hand(shown: IAutoMovieMotionHumanPosture): IAutoMovieQuaternion {
        return handBones(resolveHand(shown).pose)[handPlace]!.worldRotation;
      }
      const ended: IAutoMovieMotionHumanPosture = onPlan
        ? placed(t <= span!.ready ? span!.ready : span!.relax)
        : goaled(posture, t, projection, readGoal);
      return (onPlan ? heldOnPlan! : heldOffPlan!)(
        out,
        props.attitude(
          posture,
          t,
          hand(out),
          hand(jointCarry(posture, held, 0)),
          hand(ended),
          weight,
        ),
      );
    };
  }
}

/**
 * The posture so far with a planned member's arm and hand as its plan plays
 * them over its span.
 */
function prepareShown(
  before: IAutoMovieMotionHumanActionPlan.Read,
  side: AutoMovieHumanSide,
  { start, end }: IAutoMovieMotionHumanArmPlanned.ISpan,
  played: IAutoMovieMotionHumanArmTrajectory.Played,
): IAutoMovieMotionHumanActionPlan.Read {
  const written: ReturnType<typeof prepareHumanArmPlayedWritten> =
    prepareHumanArmPlayedWritten(side);
  return (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
    const posture: IAutoMovieMotionHumanPosture = before(
      t,
      projection,
      evaluation,
    );
    if (t < start || t > end) return posture;
    const arm: IAutoMovieMotionHumanArmTrajectory.IPlayed = played(t);
    return written(posture, arm, arm.digits);
  };
}

type ArmGroupResult = ReturnType<
  NonNullable<IAutoMovieMotionHumanPrimitive.IArmPlan["stage"]>["solve"]
>;

/** A member of a staged arm group at its authored place and time. */
interface IMember {
  member: IAutoMovieMotionHumanArmCarry.ICarry;
  at: number;
  own: IAutoMovieMotionHumanArmPlanned.ISpan;
}
