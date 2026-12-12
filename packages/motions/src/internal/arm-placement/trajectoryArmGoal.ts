import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmCarry,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMoviePose,
} from "@automovie/interface";

import type { IHumanArmPlannedDecision } from "../../internal/arm-pose-planning/IHumanArmPlannedDecision";
import { humanArmPlannedTogether } from "../../internal/arm-pose-planning/humanArmPlannedTogether";
import { motionHumanArmPlannedChoice } from "../../internal/arm-pose-planning/motionHumanArmPlannedChoice";
import type { ITrajectoryArmGoalArm } from "../../internal/arm-targeting/ITrajectoryArmGoalArm";
import type { ITrajectoryArmGoalEndings } from "../../internal/arm-targeting/ITrajectoryArmGoalEndings";
import type { ITrajectoryArmGoalProps } from "../../internal/arm-targeting/ITrajectoryArmGoalProps";
import type { TrajectoryArmGoalBone } from "../../internal/arm-targeting/TrajectoryArmGoalBone";
import { placeHumanArmFamily } from "../../internal/arm-targeting/placeHumanArmFamily";
import { prepareTrajectoryArmGoalBaseEnded } from "../../internal/arm-targeting/prepareTrajectoryArmGoalBaseEnded";
import { prepareTrajectoryArmGoalShownRests } from "../../internal/arm-targeting/prepareTrajectoryArmGoalShownRests";
import { trajectoryArmGoalBase } from "../../internal/arm-targeting/trajectoryArmGoalBase";
import { trajectoryArmGoalBones } from "../../internal/arm-targeting/trajectoryArmGoalBones";
import { trajectoryArmGoalKnotted } from "../../internal/arm-targeting/trajectoryArmGoalKnotted";
import { trajectoryArmGoalRest } from "../../internal/arm-targeting/trajectoryArmGoalRest";
import { humanArmCarryCarried } from "../../internal/arm-trajectory/humanArmCarryCarried";
import { prepareHumanArmTransportChoice } from "../../internal/arm-trajectory/prepareHumanArmTransportChoice";
import { prepareResolveHumanPosture } from "../../internal/body-kinematics/prepareResolveHumanPosture";
import { composeMotionHumanAction } from "../../internal/phase-clock/composeMotionHumanAction";
import { motionClock } from "../../internal/phase-clock/motionClock";
import { prepareMotionIntervalProgress } from "../../internal/phase-clock/prepareMotionIntervalProgress";
import { prepareHumanArmAnglesAngles } from "./prepareHumanArmAnglesAngles";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IComposedHumanActionPlan } from "../phase-clock/IComposedHumanActionPlan";

/**
 * A law's arm goal, written afresh at every second of its plan, planned instead
 * as one admitted trajectory of the arm over a span
 * (`humanArmCarryCarried` with the span).
 *
 * A plan whose posture writes a moving or turning arm goal at each second
 * leaves the limb fit to solve every second alone: where two arm solutions
 * nearly tie, one instant takes the other branch and the arm pops (a 93° turn
 * of the upper arm within 1/120 s in a floor pick-up), and nothing admits the
 * trajectory against the body or the floor. Here the plan's own goal is read at the
 * span's instants and the arm is laid once: the reach from `rest` to the hold,
 * then the hold fitted instant by instant on the branch and swivel the instant
 * before chose, then the return, admitted under the trajectory's clearance and
 * speed bounds or optimised (`AutoMovieMotionHumanArmTrajectory`,
 * `HumanArmTrajectory`). Everything else of the plan (the body, the other
 * limbs, the digits, the events, contacts, holds and refusals) is the plan's
 * own; only its posture is replaced, and the law's plan stays readable for
 * judgements of the goal (`goals`). A stroke whose hold is its delivery
 * declares its own speed bound (`pace`), which the trajectory is admitted against
 * in place of a reach's pace. A goal on another performer is laid causally: the
 * law gives the goal as the performer perceived it when the plan starts
 * (`perceived`), so the trajectory never reads the other performer ahead of that
 * second, and may follow the live goal on the hold by a bounded correction
 * (`tracked`). Two arms on one implement, or an arm and its support, are laid
 * in one trajectory (`with`) as one trajectory problem, the hands on the implement
 * excused from each other by their declared `grasp`. After the span the arm
 * keeps the angles its trajectory ended with, carried by the body: a hand that
 * holds what it lifted rides up with a body that straightens, with no goal left
 * to solve.
 *
 * A plan whose hand moves between several keys (a grip, a carry to a second
 * grip, a placement) names its later transports (`transports`): each is laid
 * as its own admitted trajectory, its reach leaving from the arm the trajectory before
 * it left and arriving on the plan's goal at its `ready`, so every transport
 * between keys is the planner's joint-space trajectory within the arm's range, the
 * turn of the hand included, and only each hold follows the goal instant by
 * instant.
 * Parameter props: The plan, the arm, its rest, its span and the carry's optional
 * members.
 * Returns: The plan with the arm written by its planned trajectory.
 * When no arm trajectory meets the trajectory's constraints
 * (`humanArmCarryCarried`), as the plan is composed.
 * When the plan writes no goal for the arm at an instant the
 * trajectory reads.
 */
export function trajectoryArmGoal(
  props: ITrajectoryArmGoalProps,
): IAutoMovieMotionHumanActionPlan {
  const later: NonNullable<ITrajectoryArmGoalProps["transports"]> =
    props.transports ?? [];
  if (later.length === 0) return lay(props);
  // The trajectories' goals' families (`IAutoMovieHumanLimbGoal.IFamily`), each
  // read where its trajectory's planner reads it, at its hold's first instant:
  // chosen as one, since a choice one trajectory admits may leave a later trajectory
  // none (a pinch's turn that leaves the palm grip no admitted turn).
  const left: boolean = props.side === "left";
  const families: IAutoMovieHumanLimbGoal.IFamily[] = [];
  for (const span of [props.span, ...later]) {
    const { limbs }: IAutoMovieMotionHumanPosture = props.plan.posture(
      span.ready,
    );
    const family: IAutoMovieHumanLimbGoal.IFamily | undefined = (
      left ? limbs.leftArm : limbs.rightArm
    )?.family;
    if (family !== undefined && placeHumanArmFamily(families, family) < 0)
      families.push(family);
  }
  const prepareSelection: ITrajectoryArmGoalProps["prepareSelection"] =
    props.prepareSelection;
  if (prepareSelection !== undefined && families.length > 0) {
    // The law binds all its goals and contacts to each candidate. Placement
    // already needs the chosen arm and fingers for the next action's entry,
    // so use the same admission when placing and when preparing to play.
    const result: ArmPreparation = prepareHumanArmTransportChoice<
      IArmTrajectoryPlan,
      readonly IAutoMovieMotionHumanArmTrajectory.Played[]
    >(
      families,
      later.length + 1,
      (values) => {
        const selected: ITrajectoryArmGoalProps = {
          ...props,
          plan: prepareSelection(families, values),
        };
        return (span, previous, trial, replay, remember): ArmPreparation => {
          const decision: IHumanArmPlannedDecision = {
            families,
            values,
            trial,
            ...(replay === undefined && remember === undefined
              ? {}
              : {
                  transport: {
                    ...(replay === undefined ? {} : { replay }),
                    ...(remember === undefined ? {} : { remember }),
                  },
                }),
          };
          const traced: IArmTrajectoryPlan =
            previous === undefined
              ? lay({ ...selected, after: "angles" }, decision)
              : layTransport(selected, later, span - 1, previous, decision);
          return prepareArm(traced);
        };
      },
      props.firstSpanForFamily === undefined
        ? undefined
        : families.map(props.firstSpanForFamily),
    );
    if (result.success && result.warnings === undefined) return result.value;
    return { ...(result.value ?? props.plan), prepare: (): ArmPreparation => result };
  }
  const initial: IAutoMovieMotionHumanActionPlan = chain(props, later);
  if (families.length === 0) return initial;
  return {
    ...initial,
    // The choice is the planner's own search over every trajectory's families at
    // once (`motionHumanArmPlannedChoice`), a choice admitted where every
    // trajectory, laid in turn from the arm the one before left, is admitted by
    // its planner's own admission (`IHumanArmPlannedDecision`);
    // the trajectories are then laid at it and solved.
    prepare: (): ReturnType<typeof readPreparedHumanPlan> => {
      const values: readonly (readonly number[])[] =
        motionHumanArmPlannedChoice(
          families,
          (choice: readonly (readonly number[])[]): true | undefined => {
            for (const [place, family] of families.entries())
              if ("choose" in family) family.choose(choice[place]!);
            try {
              return readPreparedHumanPlan(selected(choice, true)).success ? true : undefined;
            } catch (error: unknown) {
              if (isHumanMotionAbort(error)) return undefined;
              throw error;
            }
          },
        ).values;
      for (const [place, family] of families.entries())
        if ("choose" in family) family.choose(values[place]!);
      const traced: IAutoMovieMotionHumanActionPlan = selected(values, false);
      return readPreparedHumanPlan(traced);
    },
  };

  function selected(
    values: readonly (readonly number[])[],
    trial: boolean,
  ): IAutoMovieMotionHumanActionPlan {
    return chain(props, later, { families, values, trial });
  }
}

/**
 * The trajectories of an arm over its first span and its later transports, each
 * laid from the arm the one before left (`trajectoryArmGoal.transports`).
 */
function chain(
  props: ITrajectoryArmGoalProps,
  later: NonNullable<ITrajectoryArmGoalProps["transports"]>,
  decision?: IHumanArmPlannedDecision,
): IAutoMovieMotionHumanActionPlan {
  // Every trajectory but the last keeps the angles it ended with until the next
  // one takes the arm over. Bind each predecessor before reading its outgoing
  // joints and digits for the next trajectory's starting pose.
  let traced: IArmTrajectoryPlan = lay({ ...props, after: "angles" }, decision);
  const warnings: IAutoMovieMotionError[] = [];
  for (const i of later.keys()) {
    const previous: ArmPreparation = prepareArm(traced);
    if (!previous.success)
      return {
        ...(previous.value ?? traced),
        prepare: (): ArmPreparation => withContactWarnings(previous, { warnings }),
      };
    if (previous.warnings !== undefined) warnings.push(...previous.warnings);
    traced = layTransport(props, later, i, previous.value, decision);
  }
  return {
    ...traced,
    goals: props.plan,
    ...(warnings.length === 0 ? {} : {
      prepare: (): ArmPreparation => withContactWarnings(prepareArm(traced), { warnings }),
    }),
  };
}

function prepareArm(plan: IArmTrajectoryPlan): ArmPreparation {
  return plan.prepare?.() ?? { success: true, value: plan };
}

/** Lay the next transport on the joints and digits the last span showed. */
function layTransport(
  props: ITrajectoryArmGoalProps,
  later: NonNullable<ITrajectoryArmGoalProps["transports"]>,
  index: number,
  previous: IArmTrajectoryPlan,
  decision?: IHumanArmPlannedDecision,
): IArmTrajectoryPlan {
  const { hold, held, ...span } = later[index]!;
  return lay(
    {
      context: props.context,
      side: props.side,
      plan: previous.goals ?? props.plan,
      base: previous,
      span,
      ...(hold === undefined ? {} : { hold }),
      ...(held === undefined ? {} : { held }),
      after: index === later.length - 1 ? (props.after ?? "goal") : "angles",
      ...(props.disc === undefined ? {} : { disc: props.disc }),
      ...(props.skinDistance === undefined
        ? {}
        : { skinDistance: props.skinDistance }),
      ...(props.grasp === undefined ? {} : { grasp: props.grasp }),
      ...(props.on === undefined ? {} : { on: props.on }),
      ...(props.pace === undefined ? {} : { pace: props.pace }),
      ...(props.certificateOnly === true ? { certificateOnly: true } : {}),
    },
    decision,
    previous.readOutgoing,
  );
}

/**
 * One admitted trajectory of the plan's arms over one span (`trajectoryArmGoal`).
 */
function lay(
  props: ITrajectoryArmGoalProps,
  decision?: IHumanArmPlannedDecision,
  previousEnd?: IAutoMovieMotionHumanActionPlan.Read,
): IArmTrajectoryPlan {
  const { plan }: ITrajectoryArmGoalProps = props;
  const armDecision: IHumanArmPlannedDecision | undefined =
    props.certificateOnly === true
      ? {
          ...(decision ?? { families: [], values: [], trial: false }),
          certificateOnly: true,
        }
      : decision;
  const arms: readonly ITrajectoryArmGoalArm[] = [props, ...(props.with ?? [])];
  const spans: readonly IAutoMovieMotionHumanArmPlanned.ISpan[] = arms.map(
    (arm: ITrajectoryArmGoalArm): IAutoMovieMotionHumanArmPlanned.ISpan =>
      arm.span ?? props.span,
  );
  // Arms traced together are one trajectory problem: one group, solved
  // when the first of them is prepared, each arm on its own hold.
  const group: IAutoMovieMotionHumanArmPlanned.ITogether | undefined =
    props.together ?? (arms.length > 1 ? humanArmPlannedTogether() : undefined);
  const beside: IAutoMovieMotionHumanArmPlanned.ITogether | undefined =
    props.beside;
  const endingOwner: object = {};
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(props.context.body);
  function read(
    t: number,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ): IAutoMovieMotionHumanPosture {
    return plan.posture(t, projection);
  }

  // Each arm's angles where its trajectory is to end, kept until the composition
  // is laid (trajectoryArmGoalBase), solved once here.
  const returned: readonly IAutoMovieMotionHumanPosture["joints"][] = arms.map(
    (
      arm: ITrajectoryArmGoalArm,
      a: number,
    ): IAutoMovieMotionHumanPosture["joints"] => {
      const back: IAutoMoviePose = resolve(read(spans[a]!.end)).pose;
      const chain: readonly TrajectoryArmGoalBone[] = trajectoryArmGoalBones(
        arm.side,
      );
      const angles: IAutoMovieMotionHumanPosture["joints"] = {};
      for (const joint of back.joints)
        if (
          joint.bone === chain[0] ||
          joint.bone === chain[1] ||
          joint.bone === chain[2]
        )
          angles[joint.bone] = [
            joint.flexion ?? 0,
            joint.abduction ?? 0,
            joint.twist ?? 0,
          ];
      return angles;
    },
  );

  // Whether the trajectory is laid: the composition below prepares it, and its
  // planner reads each arm's goal at the seconds it reads the base at, so
  // until then the base reads the whole posture, shared with the goal.
  let laid: boolean = false;
  const base: IAutoMovieMotionHumanActionPlan = trajectoryArmGoalBase({
    props,
    plan,
    arms,
    endingOwner,
    returned,
    laid: (): boolean => laid,
    composed: (): IAutoMovieMotionHumanActionPlan => outgoing,
  });
  // What the display shows of the arms before their trajectories, which a trajectory
  // starting after its action leaves from (`trajectoryArmGoalShownRests`): read
  // once per start the group's arms share.
  const shownAt: (t: number) => IAutoMovieMotionHumanPosture =
    props.base === undefined
      ? (t: number): IAutoMovieMotionHumanPosture => read(t)
      : (t: number): IAutoMovieMotionHumanPosture => props.base!.posture(t);
  const rests: (IAutoMovieMotionHumanArmAngles.IAngles | undefined)[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const [a, span] of spans.entries()) {
    if (rests[a] !== undefined || span.start <= 1e-9) continue;
    const together: readonly number[] = [...spans.keys()].filter(
      (other: number): boolean => spans[other]!.start === span.start,
    );
    const resting: ReturnType<ReturnType<typeof prepareTrajectoryArmGoalShownRests>> = prepareTrajectoryArmGoalShownRests(
      props.context,
      plan,
      previousEnd === undefined
        ? shownAt
        : (t: number): IAutoMovieMotionHumanPosture =>
            t === span.start ? previousEnd(t) : shownAt(t),
      together.map((other: number): ITrajectoryArmGoalArm => arms[other]!),
    )(span.start);
    if (!resting.success) {
      const kept: IAutoMovieMotionHumanActionPlan = props.base ?? plan;
      return {
        ...kept,
        readOutgoing: kept.posture,
        prepare: (): ArmPreparation => withContactWarnings(resting, { warnings }),
      };
    }
    if (resting.warnings !== undefined) warnings.push(...resting.warnings);
    resting.value.forEach(
      (rest: IAutoMovieMotionHumanArmAngles.IAngles, i: number): void => {
        rests[together[i]!] = rest;
      },
    );
  }
  // The plan's events, seconds: each one inside an arm's hold carries the
  // goal's pose there and is a waypoint of its trajectory (`ISpan.knots`).
  const events: readonly number[] = plan.events.map(
    (event: IAutoMovieMotionEvent): number => event.time,
  );
  const primitives: IAutoMovieMotionHumanPrimitive[] = arms.map(
    (
      arm: ITrajectoryArmGoalArm,
      a: number,
    ): IAutoMovieMotionHumanPrimitive => {
      const left: boolean = arm.side === "left";
      const span: IAutoMovieMotionHumanArmPlanned.ISpan =
        trajectoryArmGoalKnotted(spans[a]!, events);
      const rise: (t: number) => number = prepareMotionIntervalProgress(
        span.start,
        span.ready,
      );
      const fall: (t: number) => number = prepareMotionIntervalProgress(
        span.relax,
        span.end,
      );
      function prepareGoal(
        readGoal: IAutoMovieMotionHumanActionPlan.Read,
      ): IAutoMovieMotionHumanArmCarry.ICarry["goal"] {
        return (
          _posture: IAutoMovieMotionHumanPosture,
          t: number,
          projection?: IAutoMovieMotionHumanPosture.Projection,
        ): IAutoMovieHumanLimbGoal => {
          const { limbs }: IAutoMovieMotionHumanPosture = readGoal(t, projection);
          const goal: IAutoMovieHumanLimbGoal | undefined = left
            ? limbs.leftArm
            : limbs.rightArm;
          if (goal === undefined)
            throw new Error(
              `The plan writes no ${left ? "leftArm" : "rightArm"} goal at ${t} s for its trajectory to read`,
            );
          return goal;
        };
      }
      const replay: IAutoMovieMotionHumanArmTrajectory.Played | undefined =
        decision?.transport?.replay?.[a];
      return humanArmCarryCarried({
        ...(group === undefined ? {} : { together: group }),
        ...(beside === undefined ? {} : { beside }),
        ...(arm.disc === undefined ? {} : { disc: arm.disc }),
        ...(arm.skinDistance === undefined
          ? {}
          : { skinDistance: arm.skinDistance }),
        ...(arm.grasp === undefined ? {} : { grasp: arm.grasp }),
        // A hand on an implement the other hand carries rides that hand's
        // planned site (`IAutoMovieMotionHumanArmCarry.ICarry.on`).
        ...(arm.on === undefined ? {} : { on: arm.on }),
        // The law's own fit of the hold's first goal, which the hold continues.
        ...(arm.hold === undefined ? {} : { hold: arm.hold }),
        // The object the hand holds over this span, kept clear of the body as
        // one of the hand's colliders (MoveIt `AttachedBody`).
        ...(arm.held === undefined ? {} : { held: arm.held }),
        ...(props.pace === undefined ? {} : { pace: props.pace }),
        ...(arm.perceived === undefined ? {} : { perceived: arm.perceived }),
        ...(arm.tracked === undefined ? {} : { tracked: arm.tracked }),
        body: props.context.body,
        side: arm.side,
        start: span.start,
        end: span.end,
        span,
        // A trajectory leaves from the arm the display shows as it takes over:
        // the entry's at the action's start, and the plan's own as the display
        // shows it there for a trajectory that starts later
        // (`trajectoryArmGoalShownRests`), so the seam before the span meets it.
        rest: rests[a] ?? trajectoryArmGoalRest(props.context, arm),
        // A return ends on the plan's own arm at the span's end, which the
        // plan shows from there on, or whose angles the arm keeps after it
        // (`after: "angles"`), so the seam after the span meets it.
        ...(span.relax < span.end - 1e-9
          ? {
              back: prepareHumanArmAnglesAngles(arm.side)(
                resolve(read(span.end)).pose,
              ),
            }
          : {}),
        // A span that holds to its end is read there at the hold's last second.
        weight:
          span.relax < span.end
            ? (t: number): number => (t < span.relax ? rise(t) : 1 - fall(t))
            : (t: number): number => (t > span.relax ? 0 : rise(t)),
        goal: prepareGoal(read),
      }, armDecision, (base: IAutoMovieMotionHumanActionPlan) =>
        prepareGoal(base.goals?.posture ?? read),
      replay === undefined
        ? undefined
        : (): IAutoMovieMotionHumanArmTrajectory.Played => replay,
      );
    },
  );
  // Read by the base only after the span, once the composition exists.
  const composition: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base,
    clock: motionClock(
      plan.end,
      plan.events.map(
        (e: IAutoMovieMotionEvent): IAutoMovieMotionClockInstant => ({
          name: e.name,
          time: e.time,
        }),
      ),
    ),
    primitives,
  });
  if (!composition.success) {
    const kept: IAutoMovieMotionHumanActionPlan = composition.value ?? props.base ?? plan;
    const readOutgoing: IAutoMovieMotionHumanActionPlan.Read = composition.value?.prepareOutgoing() ?? kept.posture;
    const value: IArmTrajectoryPlan | null = composition.value === null
      ? null
      : { ...composition.value, prepare: undefined, readOutgoing };
    return {
      ...kept,
      readOutgoing,
      prepare: (): ArmPreparation => withContactWarnings({ ...composition, value }, { warnings }),
    };
  }
  const composed: IComposedHumanActionPlan = composition.value;
  const outgoing: IAutoMovieMotionHumanActionPlan = {
    ...composed,
    posture: composed.prepareOutgoing(),
  };
  laid = true;
  const endings: readonly ReturnType<
    typeof prepareTrajectoryArmGoalBaseEnded
  >[] = arms.map(({ side }: ITrajectoryArmGoalArm) =>
    prepareTrajectoryArmGoalBaseEnded(side),
  );
  // An arm that follows its partner live (`tracked`) is planned by its
  // follower; the composition names it (`IAutoMovieMotionHumanActionPlan.follows`),
  // so a plan-level reading of the plan's own goals never reads the partner.
  const traced: IArmTrajectoryPlan = {
    ...plan,
    posture: composed.posture,
    readOutgoing: outgoing.posture,
    ...(composed.armChoices === undefined
      ? {}
      : { armChoices: composed.armChoices }),
    ...(composed.preparePosture === undefined
      ? {}
      : { preparePosture: composed.preparePosture }),
    // The composition's preparation runs the law's own and solves the arms'
    // trajectories on it, and then each arm's ending angles the base keeps after
    // its trajectory.
    prepare: (): ArmPreparation => {
      const prepared: ReturnType<typeof composeMotionHumanAction> = composed.prepare?.() ?? { success: true, value: composed };
      if (!prepared.success) {
        const value: IArmTrajectoryPlan | null = prepared.value === null
          ? null
          : { ...prepared.value, prepare: undefined, readOutgoing: prepared.value.prepareOutgoing() };
        return withContactWarnings({ ...prepared, value }, { warnings }, composition);
      }
      const solved: IComposedHumanActionPlan = prepared.value;
      const readEnd: IAutoMovieMotionHumanActionPlan.Read =
        solved.prepareOutgoing();
      const kept: IAutoMovieMotionHumanPosture["joints"][] = [];
      const closing: ITrajectoryArmGoalEndings = {
        owner: endingOwner,
        read: (a: number): IAutoMovieMotionHumanPosture["joints"] =>
          kept[a] ??
          endings[a]!(readEnd(spans[a]!.end, undefined, { loan: closing })),
      };
      for (const a of endings.keys()) kept.push(closing.read(a));
      const loan: ITrajectoryArmGoalEndings = {
        owner: endingOwner,
        read: (a: number): IAutoMovieMotionHumanPosture["joints"] => kept[a]!,
      };
      function prepareRead(
        source: IAutoMovieMotionHumanActionPlan.Read,
      ): IAutoMovieMotionHumanActionPlan.Read {
        return (
          t: number,
          projection?: IAutoMovieMotionHumanPosture.Projection,
          evaluation?: IAutoMovieMotionHumanEvaluation,
        ): IAutoMovieMotionHumanPosture =>
          source(t, projection, { ...evaluation, loan });
      }
      const source: IAutoMovieMotionHumanActionPlan = solved.goals ?? plan;
      const { prepare: _prepare, preparePosture: _preparePosture, ...ready } =
        source;
      const value: IArmTrajectoryPlan = {
        ...ready,
        posture: prepareRead(solved.posture),
        readOutgoing: prepareRead(readEnd),
        goals: source,
        ...(solved.follows === undefined ? {} : { follows: solved.follows }),
        ...(solved.armChoices === undefined
          ? {}
          : { armChoices: solved.armChoices }),
        ...(solved.preparePosture === undefined
          ? {}
          : {
              preparePosture: (channels) =>
                prepareRead(solved.preparePosture!(channels)),
            }),
      };
      return withContactWarnings({ ...prepared, value }, { warnings }, composition);
    },
    ...(composed.follows === undefined ? {} : { follows: composed.follows }),
    goals: composed.goals ?? plan,
  };
  return traced;
}

/** An admitted arm layer with a one-sided read for a following layer. */
interface IArmTrajectoryPlan extends IAutoMovieMotionHumanActionPlan {
  readOutgoing: IAutoMovieMotionHumanActionPlan.Read;
  prepare?(): ArmPreparation;
}

type ArmPreparation = IAutoMovieResult<IArmTrajectoryPlan, IAutoMovieMotionError, IArmTrajectoryPlan | null>;
