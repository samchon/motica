import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmCarry,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanComposeAutoMovieMotionHumanAction,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanFollow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionWeaponContact,
  IAutoMovieMotionWeaponPath,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_CHANNEL_MASK_ALL } from "../action-channels/HUMAN_CHANNEL_MASK_ALL";
import { HUMAN_CHANNEL_MASK_LEGGED } from "../action-channels/HUMAN_CHANNEL_MASK_LEGGED";
import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { humanChannelBit } from "../action-channels/humanChannelBit";
import { humanChannelMask } from "../action-channels/humanChannelMask";
import { humanMaskChannels } from "../action-channels/humanMaskChannels";
import { prepareHumanChannelMerge } from "../action-channels/prepareHumanChannelMerge";
import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanContactSeconds } from "../human-contact-windows/humanContactSeconds";
import type { IComposedHumanActionPlan } from "./IComposedHumanActionPlan";
import type { IComposedHumanClaim } from "./IComposedHumanClaim";
import type { IComposedHumanReads } from "./IComposedHumanReads";
import { prepareHumanPrimitiveHolds } from "./prepareHumanPrimitiveHolds";
import { prepareHumanPrimitiveReads } from "./prepareHumanPrimitiveReads";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * An action composed of part primitives over a base.
 *
 * The base is the posture every unclaimed channel keeps (standing, a fighting
 * stance, seated, walking). The clock gives the duration and the events. At a
 * second, the base's posture is taken and every primitive whose window holds
 * that second writes its channels onto it, in
 * HUMAN_CHANNEL_ORDER, so an arm reads the trunk the
 * action already placed. The plan's contact windows and weapons are the base's
 * followed by the primitives', and its `channels` are the channels some
 * primitive claims, in that order; where none claims the root, the trunk or a
 * leg, the base's legs-still or still window is the plan's `legsStill`. Each
 * primitive is also given the posture so far at any second of the action
 * (`IAutoMovieMotionHumanPrimitive.write`'s `before`): the base and the
 * primitives before it, so a movement planned once over its span (an arm's
 * trajectory) reads the very postures it will be written on, and its plan is a
 * constant of the action. That plan is made here, when the action is composed
 * (`IAutoMovieMotionHumanPrimitive.prepare`, in writing order), so no posture
 * read plans and a plan that cannot be made refuses the action; what a
 * primitive reads of other performers is solved once the performance is placed
 * (`IAutoMovieMotionHumanPrimitive.ready`, called by the plan's `prepare`).
 * Completed posture prefixes of one evaluation's second are shared by its
 * writers within that one call. A writer receives that evaluation through its
 * prefix reader. A posture or prefix reader may demand only
 * named channels. The composer follows active writers' declared input
 * dependencies backward and leaves unrelated writers unevaluated; omitted
 * dependencies require all channels.
 * Parameter props: The base, the clock and the primitives.
 * Returns: The admitted plan or its playable prefix and planning findings.
 */
export function composeMotionHumanAction(
  props: IAutoMovieMotionHumanComposeAutoMovieMotionHumanAction.IProps,
): IAutoMovieResult<IComposedHumanActionPlan, IAutoMovieMotionError, IComposedHumanActionPlan | null> {
  const duration: number = props.clock.end;
  if (Math.abs(props.base.end - duration) > 1e-6)
    throw new Error("A composed action's base lasts as long as its clock");
  const claims: readonly IComposedHumanClaim[] = props.primitives
    .map((primitive: IAutoMovieMotionHumanPrimitive, place: number): IComposedHumanClaim => {
      const claim: number = humanChannelMask(primitive.channels);
      const channel: number =
        claim === 0 ? Infinity : 31 - Math.clz32(claim & -claim);
      return {
        primitive,
        place,
        claim,
        rank:
          (primitive.afterArms === true
            ? 2 * HUMAN_CHANNEL_ORDER.length
            : 0) + channel,
      };
    })
    .sort(
      (a: IComposedHumanClaim, b: IComposedHumanClaim): number =>
        a.rank - b.rank ||
        a.primitive.start - b.primitive.start ||
        a.place - b.place,
    );
  const primitives: readonly IAutoMovieMotionHumanPrimitive[] = claims.map(
    ({ primitive }: IComposedHumanClaim): IAutoMovieMotionHumanPrimitive => primitive,
  );
  for (const p of primitives) {
    if (p.channels.length === 0)
      throw new Error("A primitive claims at least one channel");
    if (p.start < -1e-9 || p.end < p.start || p.end > duration + 1e-9)
      throw new Error(
        `A primitive on ${p.channels.join(", ")} has a window outside its action`,
      );
  }
  for (const [i, { primitive: a, claim }] of claims.entries()) {
    for (const { primitive: b, claim: other } of claims.slice(i + 1))
      if (
        (claim & other) !== 0 &&
        Math.min(a.end, b.end) - Math.max(a.start, b.start) > 1e-9
      ) {
        const shared: AutoMovieMotionHumanChannel = a.channels.find(
          (c: AutoMovieMotionHumanChannel): boolean => (humanChannelBit(c) & other) !== 0,
        )!;
        return { success: false, value: null, errors: [toHumanMotionError({
          kind: "channel",
          axis: "channel",
          value: shared,
          reason: `Two primitives claim the ${shared} channel at the same time`,
          fix: "give one of the two movements another body part or another time",
        })] };
      }
  }
  const base: IAutoMovieMotionHumanActionPlan = props.base;

  /**
   * The completed demanded prefixes of one evaluation's second, shared by its
   * writers within that one call.
   */
  interface Evaluation {
    projection: Projection;
    base: BaseReader;

    /**
     * The explicit context the plan's posture was called with, which every
     * primitive's write of this evaluation receives.
     */
    evaluation?: IAutoMovieMotionHumanEvaluation;

    /** The clamped second requested by the caller. */
    time: number;

    /** Whether the requested second reads the outgoing side of its boundary. */
    outgoing: boolean;

    /**
     * That second's completed prefixes.
     */
    first: Prefixes;
  }

  /**
   * One second's completed prefixes: how many primitives each holds, then the
   * mask of the channels asked of it.
   */
  interface Prefixes {
    completed: IAutoMovieMotionHumanPosture[][];
  }

  /** The active synchronous read of one prepared chain. */
  interface IEvaluationScope {
    current: Evaluation | undefined;
  }

  /**
   * Fixed-claim posture merge retained by each primitive's plan.
   */
  type Merger = (
    base: IAutoMovieMotionHumanPosture,
    written: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanPosture;

  /**
   * Genuine direct ROM metadata borrowed with the same synchronous query.
   */
  type Projection = IAutoMovieMotionHumanPosture.Projection | undefined;
  type BaseReader = (demand: number) => IAutoMovieMotionHumanActionPlan.Read;

  /**
   * A prefix of the composition at a clamped second, on an evaluation and for
   * the mask of the channels asked of it.
   */
  type Prefix = (
    t: number,
    current: Evaluation,
    demand: number,
  ) => IAutoMovieMotionHumanPosture;

  /**
   * A primitive as the composition writes it, with the reader of the posture
   * before it and the channels it writes: its claimed ones and the hands it
   * plays (`IAutoMovieMotionHumanPrimitive.plays`), taken from its write as the
   * claimed ones are.
   */
  interface IWriter {
    primitive: IAutoMovieMotionHumanPrimitive;
    mask: number;
    reads: IComposedHumanReads;
    spansAction: boolean;
  }

  /**
   * Primitives written in order, and the prefix that holds them all.
   */
  interface IChain {
    writers: readonly IWriter[];
    prefix: Prefix;
    base: IAutoMovieMotionHumanActionPlan;
    choices: IAutoMovieHumanLimbGoal.Choices | undefined;
    scope: IEvaluationScope;
    warnings: readonly IAutoMovieMotionError[];
    errors?: readonly IAutoMovieMotionError[];
  }

  interface IArmSlot {
    first: number;
    slot: number;
    member: number;
    members: readonly IAutoMovieMotionHumanArmCarry.ICarry[];
    stage: NonNullable<IAutoMovieMotionHumanPrimitive.IArmPlan["stage"]>;
  }

  const authoredArmGroups: {
    declaration: IAutoMovieMotionHumanPrimitive.IArmPlan["group"];
    members: {
      index: number;
      armPlan: IAutoMovieMotionHumanPrimitive.IArmPlan;
    }[];
  }[] = [];
  for (const [index, { armPlan }] of primitives.entries()) {
    if (armPlan === undefined) continue;
    const found = authoredArmGroups.find(
      ({ declaration }): boolean => declaration === armPlan.group,
    );
    const member = { index, armPlan };
    if (found === undefined)
      authoredArmGroups.push({ declaration: armPlan.group, members: [member] });
    else found.members.push(member);
  }
  const stagedArms: (IArmSlot | undefined)[] = [];
  for (const [slot, group] of authoredArmGroups.entries()) {
    const leader = group.members.find(
      ({ armPlan }) => armPlan.stage !== undefined,
    );
    if (leader === undefined) continue;
    const ordered = group.members.sort(
      (a, b) => a.armPlan.member - b.armPlan.member,
    );
    const members: IAutoMovieMotionHumanArmCarry.ICarry[] = [];
    let previous: number | undefined;
    for (const { index, armPlan } of ordered) {
      // A caller can place the same declared member on separate windows.
      if (armPlan.member !== previous) members.push(armPlan.carry);
      previous = armPlan.member;
      if (armPlan.stage === undefined) continue;
      stagedArms[index] = {
        first: leader.index,
        slot,
        member: members.length - 1,
        members,
        stage: armPlan.stage,
      };
    }
  }

  const provisional: IChain = prepareComposition(base, primitives, "prepare");
  const complete: boolean = provisional.errors === undefined;
  const admitted = provisional.writers.map(({ primitive }) => primitive);
  const preparedPosture = preparePosture(provisional);
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    ...base.contacts,
    ...admitted.flatMap((primitive) => primitive.contacts ?? []),
  ].filter((contact) => complete || (
    contact.support.kind === "ground" &&
    (contact.kind === "plant" || contact.kind === "pivot" || contact.kind === "bear")
  ));
  const weapons: IAutoMovieMotionWeaponPath[] = complete ? [
    ...(base.weapons ?? []),
    ...admitted.flatMap((primitive) => primitive.weapons ?? []),
  ] : [];

  // Primitives that move only the head, the arms and the hands leave the
  // root, the trunk and the legs as the base keeps them: still wherever the
  // base keeps its legs still or holds still altogether.
  const legsStill: { start: number; end: number } | undefined = admitted.some(
    (primitive): boolean => (humanChannelMask(primitive.channels) & HUMAN_CHANNEL_MASK_LEGGED) !== 0,
  )
    ? undefined
    : (base.legsStill ?? base.still);
  // The channels whose writer follows another performer live, each over its
  // window: the base's and the primitives' (`IAutoMovieMotionHumanPrimitive.follows`).
  const follows: IAutoMovieMotionHumanFollow[] = [
    ...(base.follows ?? []),
    ...admitted.flatMap(
      (p: IAutoMovieMotionHumanPrimitive): IAutoMovieMotionHumanFollow[] =>
        p.follows === true
          ? p.channels.map(
              (
                channel: AutoMovieMotionHumanChannel,
              ): IAutoMovieMotionHumanFollow => ({
                channel,
                start: p.start,
                end: p.end,
              }),
            )
          : [],
    ),
  ];
  const events: IAutoMovieMotionEvent[] = complete ? props.clock.events() : [];
  // The contact is one of the plan's events, named (`motionHumanContact`).
  if (complete && props.contact !== undefined)
    humanContactSeconds({ contact: props.contact, events });
  const plan: IComposedHumanActionPlan = {
    end: duration,
    events,
    contacts,
    ...(provisional.choices === undefined
      ? {}
      : {
          armChoices: provisional.choices,
          ...(base.goals === undefined
            ? {}
            : { goals: bindChoices(base.goals, provisional.choices) }),
        }),
    ...(follows.length === 0 ? {} : { follows }),
    ...(legsStill === undefined ? {} : { legsStill }),
    channels: humanMaskChannels(
      provisional.writers.reduce(
        (sum: number, { mask }: IWriter): number => sum | mask,
        0,
      ),
    ),
    ...(!complete || props.contact === undefined ? {} : { contact: props.contact }),
    ...(base.holds === undefined ? {} : { holds: base.holds }),
    // Solved once the performance is placed: the base's own solution, then
    // each primitive's on the posture so far (`IAutoMovieMotionHumanPrimitive.ready`).
    ...(!complete || (base.prepare === undefined &&
    // No primitive solves what it reads of other performers once placed.
    !primitives.some(
      (p: IAutoMovieMotionHumanPrimitive): boolean => p.ready !== undefined,
    ))
      ? {}
      : {
          prepare: (): ReturnType<NonNullable<IComposedHumanActionPlan["prepare"]>> => {
            const placed: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(base);
            if (!placed.success && placed.value === null) return { ...placed, value: null };
            const readyBase: IAutoMovieMotionHumanActionPlan = placed.value!;
            const choices = combineChoices(
              readyBase.armChoices,
              provisional.writers,
            );
            const source: IAutoMovieMotionHumanActionPlan =
              choices === undefined
                ? readyBase
                : {
                    ...readyBase,
                    armChoices: choices,
                    ...(readyBase.goals === undefined
                      ? {}
                      : { goals: bindChoices(readyBase.goals, choices) }),
                  };
            const ready: IChain = prepareComposition(
              source,
              provisional.writers.map(
                ({ primitive }: IWriter): IAutoMovieMotionHumanPrimitive =>
                  primitive,
              ),
              "ready",
            );
            const { prepare: _prepare, ...rest } = plan;
            const read: ReturnType<typeof preparePosture> = preparePosture(ready);
            const value: IComposedHumanActionPlan = {
              ...rest,
              contacts: [
                ...readyBase.contacts,
                ...ready.writers.flatMap(
                  ({
                    primitive,
                  }: IWriter): readonly IAutoMovieMotionHumanContactWindow[] =>
                    primitive.contacts ?? [],
                ),
              ],
              posture: read(),
              preparePosture: read,
              prepareOutgoing: () => preparePosture(ready, true)(),
              ...(ready.choices === undefined
                ? {}
                : { armChoices: ready.choices }),
              ...(source.goals === undefined ? {} : { goals: source.goals }),
            };
            const errors: IAutoMovieMotionError[] = [
              ...(placed.success ? [] : placed.errors),
              ...(ready.errors ?? []),
            ];
            if (errors.length === 0)
              return withContactWarnings({ success: true, value }, placed, ready);
            // Only the admitted writers can contribute to the preview.
            const { contact: _contact, weapons: _weapons, holds: _holds, stop: _stop, ...preview } = value;
            return withContactWarnings({
              success: false,
              value: {
                ...preview,
                events: [],
                contacts: value.contacts.filter((contact: IAutoMovieMotionHumanContactWindow): boolean =>
                  contact.support.kind === "ground" &&
                  (contact.kind === "plant" || contact.kind === "pivot" || contact.kind === "bear")),
              },
              errors,
            }, placed, ready);
          },
        }),
    ...(weapons.length === 0 ? {} : { weapons }),
    ...(!complete || base.stop === undefined
      ? {}
      : {
          stop: (events: readonly IAutoMovieMotionWeaponContact[]): void =>
            base.stop!(events),
        }),
    posture: preparedPosture(),
    preparePosture: preparedPosture,
    prepareOutgoing: () => preparePosture(provisional, true)(),
  };
  const warnings = provisional.warnings.length === 0 ? {} : { warnings: provisional.warnings };
  return provisional.errors === undefined
    ? { success: true, value: plan, ...warnings }
    : { success: false, value: plan, errors: provisional.errors, ...warnings };

  /**
   * A second of the action, the nearest end outside it.
   */
  function clamped(t: number): number {
    return Math.min(duration, Math.max(0, t));
  }

  function preparePosture(
    chain: IChain,
    outgoing: boolean = false,
  ): (
    channels?: readonly AutoMovieMotionHumanChannel[],
  ) => IAutoMovieMotionHumanActionPlan.Read {
    return (
      channels?: readonly AutoMovieMotionHumanChannel[],
    ): IAutoMovieMotionHumanActionPlan.Read => {
      const demand: number = channels === undefined
        ? HUMAN_CHANNEL_MASK_ALL
        : humanChannelMask(channels);
      const base: BaseReader = prepareBase(chain.base, chain.writers, demand);
      return (
        t: number,
        projection?: Projection,
        evaluation?: IAutoMovieMotionHumanEvaluation,
      ): IAutoMovieMotionHumanPosture => {
        const time: number = clamped(t);
        return evaluatePrefix(
          chain.scope,
          chain.prefix,
          time,
          {
            time,
            outgoing,
            first: { completed: [] },
            projection,
            base,
            evaluation: withChoices(evaluation, chain.choices),
          },
          demand,
        );
      };
    };
  }

  /**
   * A prefix's reader: in the caller's evaluation, or in its own during
   * preparation or when lent a different projector.
   */
  function prepareReader(
    prefix: Prefix,
    base: BaseReader,
    scope: IEvaluationScope,
    choices?: IAutoMovieMotionHumanEvaluation["armChoices"],
  ): IAutoMovieMotionHumanPrimitive.Reader {
    return (
      t: number,
      channels?: readonly AutoMovieMotionHumanChannel[],
      projector?: Projection,
      evaluation?: IAutoMovieMotionHumanEvaluation,
    ): IAutoMovieMotionHumanPosture => {
      const demand: number = channels === undefined
        ? HUMAN_CHANNEL_MASK_ALL
        : humanChannelMask(channels);
      const time: number = clamped(t);
      const current: Evaluation | undefined = scope.current;
      const active: Evaluation =
        current?.time === time &&
        (projector === undefined || projector === current.projection) &&
        (evaluation === undefined || evaluation === current.evaluation)
          ? current
          : {
              time,
              outgoing: current?.time === time && current.outgoing,
              first: { completed: [] },
              projection: projector ?? current?.projection,
              base: current?.base ?? base,
              evaluation: withChoices(
                evaluation ?? current?.evaluation,
                current?.evaluation?.armChoices ?? choices,
              ),
            };
      return evaluatePrefix(scope, prefix, time, active, demand);
    };
  }

  /**
   * Publish only the active query while its callbacks run. Another second or
   * a reentrant public query gets its own prefixes and restores this scope
   * after returning or throwing.
   */
  function evaluatePrefix(
    scope: IEvaluationScope,
    prefix: Prefix,
    time: number,
    evaluation: Evaluation,
    demand: number,
  ): IAutoMovieMotionHumanPosture {
    const previous: Evaluation | undefined = scope.current;
    if (previous === evaluation) return prefix(time, evaluation, demand);
    scope.current = evaluation;
    try {
      return prefix(time, evaluation, demand);
    } finally {
      scope.current = previous;
    }
  }

  /**
   * A prefix completed once for a second and a demand of an evaluation; a
   * failed read publishes no result.
   */
  function prepareRemembered(index: number, read: Prefix, full = false): Prefix {
    return (
      t: number,
      current: Evaluation,
      demand: number,
    ): IAutoMovieMotionHumanPosture => {
      const prefixes: Prefixes = current.first;
      const key: number = full ? HUMAN_CHANNEL_MASK_ALL : demand;
      const completed: IAutoMovieMotionHumanPosture[] =
        prefixes.completed[index] ?? [];
      prefixes.completed[index] = completed;
      const known: IAutoMovieMotionHumanPosture | undefined =
        completed[key] ?? completed[HUMAN_CHANNEL_MASK_ALL];
      if (known !== undefined) return known;
      const result: IAutoMovieMotionHumanPosture = read(t, current, key);
      completed[key] = result;
      return result;
    };
  }

  /**
   * Plan and place writers in order.
   * The prefix for each writer already contains its predecessors at this stage.
   */
  function prepareComposition(
    base: IAutoMovieMotionHumanActionPlan,
    parts: readonly IAutoMovieMotionHumanPrimitive[],
    stage: "prepare" | "ready",
  ): IChain {
    const scope: IEvaluationScope = { current: undefined };
    const solvedArms: (readonly (IAutoMovieMotionHumanArmTrajectory.Played | undefined)[] | null)[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    let errors: readonly IAutoMovieMotionError[] | undefined;
    let failedGroup: number | undefined;
    let prefix: Prefix = prepareRemembered(
      0,
      (
        t: number,
        current: Evaluation,
        demand: number,
      ): IAutoMovieMotionHumanPosture =>
        current.base(demand)(
          t,
          current.projection,
          current.evaluation,
        ),
      base.preparePosture === undefined,
    );
    const written: IWriter[] = [];
    let choices = base.armChoices;
    for (const [i, source] of parts.entries()) {
      const arm: IArmSlot | undefined = stagedArms[i];
      if (errors !== undefined && (arm === undefined || arm.slot !== failedGroup)) continue;
      const prepareBefore = (): IAutoMovieMotionHumanPrimitive.Reader =>
        prepareReader(
          prefix,
          prepareBase(base, written, HUMAN_CHANNEL_MASK_ALL),
          scope,
          choices,
        );
      let staged: IAutoMovieMotionHumanPrimitive | undefined;
      if (stage === "prepare" && arm !== undefined) {
        if (i === arm.first) {
          const solved = arm.stage.solve(prepareBefore(), arm.members);
          warnings.push(...(solved.warnings ?? []));
          solvedArms[arm.slot] = solved.value;
          if (!solved.success) {
            errors = solved.errors;
            failedGroup = arm.slot;
          }
        }
        const played = solvedArms[arm.slot]?.[arm.member];
        if (played === undefined) continue;
        staged = arm.stage.bind(played);
      } else if (stage === "ready") {
        if (source.ready !== undefined) {
          const outcome: ReturnType<typeof source.ready> = source.ready(prepareBefore(), base);
          warnings.push(...(outcome.warnings ?? []));
          if (!outcome.success) {
            errors = outcome.errors;
            break;
          }
          staged = outcome.value;
        }
      } else {
        try {
          staged = source.prepare?.(prepareBefore());
        } catch (error: unknown) {
          if (!isHumanMotionAbort(error) || error.structural) throw error;
          errors = error.findings?.map((finding) =>
            toHumanMotionError(finding.refusal, finding.time, finding.point)) ?? [error];
          break;
        }
      }
      const primitive: IAutoMovieMotionHumanPrimitive =
        staged === undefined ? source : preparedWriter(source, staged);
      const channels: readonly AutoMovieMotionHumanChannel[] =
        primitive.plays === undefined
          ? primitive.channels
          : [...primitive.channels, ...primitive.plays];
      const writer: IWriter = {
        primitive,
        mask: humanChannelMask(channels),
        reads: prepareHumanPrimitiveReads(primitive.reads),
        spansAction: primitive.start <= 0 && primitive.end >= duration,
      };
      prefix = prepareRemembered(
        i + 1,
        prepareWritten(prefix, writer, prepareHumanChannelMerge(channels), scope),
      );
      written.push(writer);
      if (primitive.armChoice !== undefined)
        choices = combineChoices(choices, [writer]);
    }
    return {
      writers: written,
      prefix,
      base,
      choices,
      scope,
      warnings,
      ...(errors === undefined ? {} : { errors }),
    };
  }

  /**
   * Preparation replaces the writer. Claims and authored contacts belong to
   * the primitive supplied to the composition, including its caller's additions.
   */
  function preparedWriter(
    source: IAutoMovieMotionHumanPrimitive,
    staged: IAutoMovieMotionHumanPrimitive,
  ): IAutoMovieMotionHumanPrimitive {
    const {
      prepare: _prepare,
      armPlan: _armPlan,
      ready: _ready,
      write: _write,
      ...shape
    } = source;
    return {
      ...shape,
      ...(staged.armChoice === undefined ? {} : { armChoice: staged.armChoice }),
      ...(staged.ready === undefined ? {} : { ready: staged.ready }),
      write: staged.write,
    };
  }

  function combineChoices(
    inherited: IAutoMovieHumanLimbGoal.Choices | undefined,
    writers: readonly IWriter[],
  ): IAutoMovieHumanLimbGoal.Choices | undefined {
    let combined:
      | Map<object, IAutoMovieMotionHumanPrimitive["write"]>
      | undefined;
    for (const { primitive: { armChoice } } of writers) {
      if (armChoice === undefined) continue;
      if ((combined ?? inherited)?.get(armChoice.owner) === armChoice.write)
        continue;
      combined ??= new Map(inherited);
      combined.set(armChoice.owner, armChoice.write);
    }
    return combined ?? inherited;
  }

  function bindChoices(
    plan: IAutoMovieMotionHumanActionPlan,
    choices: IAutoMovieHumanLimbGoal.Choices,
  ): IAutoMovieMotionHumanActionPlan {
    function bind(
      read: IAutoMovieMotionHumanActionPlan.Read,
    ): IAutoMovieMotionHumanActionPlan.Read {
      return (t, projection, evaluation) =>
        read(t, projection, withChoices(evaluation, choices));
    }
    const prepare = plan.preparePosture;
    return {
      ...plan,
      armChoices: choices,
      posture: bind(plan.posture),
      ...(prepare === undefined
        ? {}
        : { preparePosture: (channels) => bind(prepare.call(plan, channels)) }),
    };
  }

  function withChoices(
    evaluation: IAutoMovieMotionHumanEvaluation | undefined,
    choices: IAutoMovieMotionHumanEvaluation["armChoices"],
  ): IAutoMovieMotionHumanEvaluation | undefined {
    const incoming = evaluation?.armChoices;
    if (choices === undefined || choices === incoming) return evaluation;
    return {
      ...evaluation,
      armChoices:
        incoming === undefined
          ? choices
          : { get: (owner) => incoming.get(owner) ?? choices.get(owner) },
    };
  }

  /**
   * Prepare the enumerable base demands by tracing each set through the
   * prefix that receives it. An active writer may ask for the whole posture
   * at its preceding prefix, independent of its direct input demand.
   */
  function prepareBase(
    source: IAutoMovieMotionHumanActionPlan,
    writers: readonly IWriter[],
    demand: number,
  ): BaseReader {
    const { posture, preparePosture }: IAutoMovieMotionHumanActionPlan = source;
    if (preparePosture === undefined)
      return (): IAutoMovieMotionHumanActionPlan.Read => posture;
    let possible: Set<number> = new Set([demand]);
    for (let i: number = writers.length; i > 0; --i) {
      const writer: IWriter = writers[i - 1]!;
      const beneath: Set<number> = new Set();
      for (const mask of possible) {
        if ((mask & writer.mask) === 0) {
          beneath.add(mask);
          continue;
        }
        if (!writer.spansAction) beneath.add(mask);
        for (const read of writer.reads.options)
          beneath.add((mask & ~writer.mask) | read);
        beneath.add(HUMAN_CHANNEL_MASK_ALL);
      }
      possible = beneath;
    }
    const readers: (IAutoMovieMotionHumanActionPlan.Read | undefined)[] = [];
    readers[HUMAN_CHANNEL_MASK_ALL] = posture;
    for (const mask of possible)
      if (mask !== HUMAN_CHANNEL_MASK_ALL)
        readers[mask] = preparePosture.call(source, humanMaskChannels(mask));
    // An explicit partial `before` query can introduce a new demand.
    return (mask: number): IAutoMovieMotionHumanActionPlan.Read =>
      readers[mask] ?? preparePosture.call(source, humanMaskChannels(mask));
  }

  /**
   * One primitive written on the prefix before it, where it contributes to the
   * demand. A write may replace a channel without reading it; only its declared
   * prerequisites propagate backward.
   */
  function prepareWritten(
    read: Prefix,
    { primitive, mask, reads }: IWriter,
    merge: Merger,
    scope: IEvaluationScope,
  ): Prefix {
    const holds: (t: number) => boolean = prepareHumanPrimitiveHolds(
      primitive,
      duration,
    );
    const { start, end }: IAutoMovieMotionHumanPrimitive = primitive;
    return (
      t: number,
      current: Evaluation,
      demand: number,
    ): IAutoMovieMotionHumanPosture => {
      if ((mask & demand) === 0) return read(t, current, demand);
      // An outgoing read includes the ending writer. A writer starting at the
      // seam takes over on ordinary reads, and an instantaneous writer keeps
      // its exact instant on either read.
      const active: boolean =
        current.outgoing && current.time === t && end > start
          ? (start < t || start === 0) && t <= end
          : holds(t);
      if (!active) return read(t, current, demand);
      const own: number = Math.min(end, Math.max(start, t));
      const posture: IAutoMovieMotionHumanPosture = read(
        t,
        current,
        (demand & ~mask) | reads.read(own),
      );
      return merge(
        posture,
        primitive.write(
          posture,
          own,
          prepareReader(
            read,
            current.base,
            scope,
            current.evaluation?.armChoices,
          ),
          current.projection,
          current.evaluation,
        ),
      );
    };
  }
}
