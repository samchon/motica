import {
  AutoMovieEngineSchedule,
} from "@automovie/engine";
import type {
  IAutoMovieCheckLegality,
  IAutoMovieComposition,
  IAutoMovieInteractionEvent,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBlast,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceHold,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanTether,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanSegment,
  IAutoMovieRigidTransform,
  IAutoMovieSchedule,
  IAutoMovieScheduleContext,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { recordHumanRefusal } from "../human-refusal-diagnostics/recordHumanRefusal";
import { recordHumanMotionFinding } from "../human-refusal-diagnostics/recordHumanMotionFinding";
import {
  createHumanPerformanceIndex,
  findHumanPerson,
  readHumanPerformanceWhere,
  type IHumanActionIndex,
  type IHumanPerformanceIndex,
} from "../action-placement";
import { prepareFindSettledHumanSegment } from "../action-placement/prepareFindSettledHumanSegment";
import { admitHumanSharedCarry } from "../assisted-transitions/admitHumanSharedCarry";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepare as humanForcePrepare } from "../force-exchange/human-force/prepare";
import { composeHumanPerson } from "../frame-composition/composeHumanPerson";
import { prepareHumanGroupContacts } from "../group-contact/prepareHumanGroupContacts";
import type { IInitialHumanPropCustody } from "../human-contact-windows/IInitialHumanPropCustody";
import { indexSharedCarry } from "../human-contact-windows/human-performance-hold/indexSharedCarry";
import { preparePlaced as humanPerformanceHoldPreparePlaced } from "../human-contact-windows/human-performance-hold/preparePlaced";
import { prepareInitialHumanPropCustody } from "../human-contact-windows/prepareInitialHumanPropCustody";
import { arrestHumanStrikes } from "../human-hit-resolution/arrestHumanStrikes";
import { createHumanPerformancePerson } from "../human-performance-reading/createHumanPerformancePerson";
import { attach as humanPerformanceBondsAttach } from "../human-performance-reading/human-performance-bonds/attach";
import { HumanMeetingIndex } from "../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import { validate as humanPerformanceOverlaysValidate } from "../human-performance-reading/human-performance-overlays/validate";
import { prepareSweep as humanPropFlightPrepareSweep } from "../human-performance-reading/human-prop-flight/prepareSweep";
import { prepareHumanPerformance } from "../human-performance-reading/prepareHumanPerformance";
import {
  prepareHumanPerformancePropDisplay,
} from "../human-performance-reading/prepareHumanPerformancePropDisplay";
import {
  readHumanPerformancePerson,
} from "../human-performance-reading/readHumanPerformancePerson";
import { refuseMissingHumanPerformer } from "../human-performance-reading/refuseMissingHumanPerformer";
import { prepareHumanLivingIdle } from "../performance-breath/prepareHumanLivingIdle";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import {
  collectHumanObjectWriters,
} from "../object-articulation/collectHumanObjectWriters";
import { prepareHumanDrivenProp } from "../object-articulation/prepareHumanDrivenProp";
import {
  prepareHumanObjectSettlement,
} from "../object-articulation/prepareHumanObjectSettlement";
import {
  readProvisionalHumanObjectTravel,
} from "../object-articulation/readProvisionalHumanObjectTravel";
import {
  anchorHumanPerformanceLayers,
} from "../performance-layers/anchorHumanPerformanceLayers";
import {
  prepareHumanLayerWindow,
} from "../performance-layers/prepareHumanLayerWindow";
import { sourceHumanLayers } from "../performance-layers/sourceHumanLayers";
import {
  resolveHumanPerformanceSchedule,
} from "../performance-schedule/resolveHumanPerformanceSchedule";
import { prepareHumanTetherLine } from "../tethered-props/prepareHumanTetherLine";
import type { IHumanPerformanceBuildOptions } from "./IHumanPerformanceBuildOptions";
import type { IHumanPerformanceState } from "./IHumanPerformanceState";
import type { IHumanPlacementSession } from "./IHumanPlacementSession";
import { createHumanMotionAbort, isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/**
 * Everything a performance resolves and its readers share: the people with
 * their placed actions, the props, the cue tracks and the schedule,
 * built once by the constructor.
 *
 * `AutoMovieMotionHumanPerformance` is the public surface over it. The state's members are
 * public so the `AutoMovieMotionHumanPerformance*` namespaces, which hold the performance's
 * work by responsibility (placing, contacts, layers, the schedule, aiming and
 * reading), can share them; nothing outside the performance reads it, and the
 * package does not export it.
 */
export class HumanPerformanceState implements IHumanPerformanceState {
  /** Findings from this preparation and its settlement. */
  public readonly diagnostics: IAutoMovieMotionError[] = [];

  /**
   * The resolved schedule.
   */
  public readonly schedule: IAutoMovieSchedule;

  /**
   * Where each performer, prop, anchor and action of this state sits, kept in
   * step with its collections during placement.
   */
  public readonly index: IHumanPerformanceIndex = createHumanPerformanceIndex();

  /**
   * Seconds from 0 to the last action's end.
   */
  public readonly end: number;

  /**
   * The people, as the performance was given them.
   */
  public readonly performers: readonly IAutoMovieMotionHumanPerformer[];

  /**
   * The people with their placed actions, holds and layers, in the order the
   * performance declares them.
   */
  public readonly people: readonly IAutoMovieMotionHumanSegment.IPerson[];

  public groupContacts?: IHumanPerformanceState["groupContacts"];

  /**
   * The props, in the order the performance declares them.
   */
  public readonly props: readonly IAutoMovieMotionHumanPerformanceState.IPropState[];

  /**
   * The planned entities with their readers.
   */
  public readonly entities: readonly IAutoMovieMotionHumanPerformanceState.IPlannedEntity[];

  /**
   * The placed actions that carry an anchor, in placement order.
   */
  public readonly anchors: IAutoMovieMotionHumanPerformanceState.IPlacedSubject[] =
    [];

  /**
   * The meetings of the mutual actions, the only owner of their records,
   * indexed by act, cast and window so each role reads its meeting's latest
   * record in one lookup.
   */
  public readonly meetingIndex: HumanMeetingIndex = new HumanMeetingIndex();

  /**
   * The meetings of the mutual actions, in the order they were computed: the
   * index's own list, changed only through its `push` and `truncate`.
   */
  public readonly meetings: IAutoMovieMotionHumanPerformanceState.IMeetingRecord[] =
    this.meetingIndex.records;

  /**
   * The phase timings of the mutual actions, in the order they were stated.
   */
  public readonly timings: IAutoMovieMotionHumanPerformanceState.IJointTimingRecord[] =
    [];

  /**
   * By a schedule entry's walk-order index, whether it is an overlay: one rides
   * a carrier and never follows or precedes one.
   */
  public readonly riding: boolean[] = [];

  /**
   * What stands in the performers' way.
   */
  public readonly obstacles: readonly IAutoMovieMotionHumanObstacle[];

  /**
   * The forces on the performers: the scene's
   * (`AutoMovieMotionHumanPerformance.IInput.forces`), then the ones the
   * people's actions put on one another.
   */
  public readonly forces: readonly IAutoMovieMotionHumanForce[];

  /**
   * The cue tracks, by name.
   */
  public readonly cues: Readonly<
    Record<string, readonly IAutoMovieScheduleCue[]>
  >;

  /**
   * By a schedule entry's walk-order index, where an action aligned into it
   * ended it.
   */
  public readonly clipped: (number | undefined)[] = [];

  /**
   * By a schedule entry's walk-order index, the entry with the plan and clock
   * of the segment it placed, for a person with layers.
   */
  public readonly placements: IHumanPerformanceState["placements"] = [];

  /**
   * Each declared performer's layers.
   */
  public readonly layered: readonly IAutoMovieMotionHumanPerformanceState.ILayersOf[];

  /**
   * The scene's blasts (`AutoMovieMotionHumanPerformance.IInput.blasts`).
   */
  public readonly blasts: readonly IAutoMovieMotionHumanBlast.IBlast[];

  /**
   * The resolved first contacts of every person's striking weapons, in time
   * order, kept for the hit record (`HumanPerformanceHits`).
   */
  public readonly strikes: IAutoMovieMotionHumanPerformanceState.IStrike[];

  /**
   * Whether the schedule is still being resolved: until every action is placed,
   * a pose may read people not placed yet.
   */
  public resolving: boolean = true;

  /**
   * The resolver's demand placement while an action is timed
   * (`IAutoMovieMotionHumanPerformanceState.demand`).
   */
  public demand: IAutoMovieScheduleContext["demand"] = undefined;

  /**
   * The start up to which a subject holds their last placed pose while an
   * action is timed (`IAutoMovieMotionHumanPerformanceState.horizon`).
   */
  public horizon: IAutoMovieScheduleContext["horizon"] = undefined;

  /**
   * The start of a parallel group a read subject shares with the action timed
   * (`IAutoMovieMotionHumanPerformanceState.meeting`).
   */
  public meeting: IAutoMovieScheduleContext["meeting"] = undefined;

  /**
   * The placement of an anchor's waiting part while an action is timed
   * (`IAutoMovieMotionHumanPerformanceState.demandAnchor`).
   */
  public demandAnchor: IAutoMovieScheduleContext["demandAnchor"] = undefined;

  /**
   * Every hit of the placed performance in time order
   * (`HumanPerformanceHits.hits`), solved once when the performance is
   * prepared.
   */
  public hits: readonly IAutoMovieInteractionEvent[] | undefined;

  /**
   * Scoped placement recording or reuse session active only while resolving.
   */
  public placement?: IHumanPlacementSession;

  /**
   * Deferred finalization (prop settlement, segment settlement, hits, soft
   * props and group contacts) run once on the winning resolved state.
   */
  private settle?: () => void;

  /**
   * Resolve a performance.
   * Parameter input: The chain seed, the performers, the props and the composition.
   * Parameter entities: The planned entities' readers, by id; none when absent.
   * Parameter exerted: The forces the people's actions put on one another, in
   * film seconds (`HumanPerformanceForces`), after the scene's; none when
   * absent.
   * Parameter options: Internal provisional/reuse controls for joint cue and
   * force reconciliation.
   */
  public constructor(
    input: IAutoMovieMotionHumanPerformance.IInput,
    entities: readonly IAutoMovieMotionHumanPerformanceState.IPlannedEntity[] = [],
    exerted: readonly IAutoMovieMotionHumanForce[] = [],
    options?: IHumanPerformanceBuildOptions,
  ) {
    this.entities = entities;
    const indexed: IHumanPerformanceIndex = this.index;
    const { props, holds, diagnostics }: IInitialHumanPropCustody =
      options?.initialProps ?? prepareInitialHumanPropCustody(input);
    this.diagnostics.push(...diagnostics);
    const incoming: IAutoMovieMotionHumanPerformanceState.ITethered[][] =
      props.map((): IAutoMovieMotionHumanPerformanceState.ITethered[] => []);
    this.props = props.map(
      (
        prop: IAutoMovieMotionHumanProp,
        index: number,
      ): IAutoMovieMotionHumanPerformanceState.IPropState => {
        indexed.props.set(prop.subject, index);
        const state: IAutoMovieMotionHumanPerformanceState.IPropState = {
          prop,
          sharedCarry: [],
          driven: prepareHumanDrivenProp(prop.subject),
          tethered: incoming[index]!,
          writers: (refuseTrack): readonly IAutoMovieMotionHumanPerformanceState.IWriter[] =>
            collectHumanObjectWriters(this, prop, refuseTrack),
          travel: (t: number): Record<string, number> | undefined =>
            readProvisionalHumanObjectTravel(state.writers(), t),
          flights: (
            through?: number,
          ): readonly IAutoMovieMotionHumanPropFlight.IFlight[] =>
            // Placement can draw a partial path. The final sweep records the findings.
            sweep(through).value,
          frame: (
            t: number,
            own?: IAutoMovieMotionHumanPerformanceHold.IPropOwn,
            path: readonly IAutoMovieMotionHumanPerformanceState.IMountVisit[] = [],
          ): IAutoMovieRigidTransform =>
            placed[index]!(t, own, path),
        };
        const sweep: ReturnType<typeof humanPropFlightPrepareSweep> =
          humanPropFlightPrepareSweep(this, state);
        return state;
      },
    );
    for (const state of this.props) {
      if (state.prop.tethers === undefined) continue;
      state.lines = state.prop.tethers.map(
        (tether: IAutoMovieMotionHumanTether): ReturnType<typeof prepareHumanTetherLine> => {
          const line: ReturnType<typeof prepareHumanTetherLine> = prepareHumanTetherLine(this, state, tether);
          this.diagnostics.push(...(line.warnings ?? []));
          if (line.success) incoming[indexed.props.get(tether.to.prop)!]!.push(line.value);
          else this.diagnostics.push(...line.errors);
          return line;
        },
      );
    }
    for (const state of this.props)
      state.display = prepareHumanPerformancePropDisplay(this, state);
    indexSharedCarry(input, this);
    this.performers = [...input.performers];
    this.cues = input.cues ?? {};
    this.obstacles = input.obstacles ?? [];
    this.forces = [...(input.forces?.map(humanForcePrepare) ?? []), ...exerted];
    this.blasts = input.blasts ?? [];
    this.layered = sourceHumanLayers(input.layers);
    const people: IAutoMovieMotionHumanSegment.IPerson[] = [];
    this.people = people;
    const bodyStand: Map<
      IAutoMovieMotionHumanBody,
      ReturnType<typeof prepareStandPosture>
    > = new Map();
    const bodyResolve: Map<
      IAutoMovieMotionHumanBody,
      ReturnType<typeof prepareResolveHumanPosture>
    > = new Map();
    for (const performer of input.performers) {
      const subject: string = performer.subject;
      if (indexed.people.has(subject))
        throw createHumanMotionAbort({
            kind: "participant",
            performer: subject,
            axis: "performers",
            value: subject,
            reason: `two performers are named ${subject}`,
            fix: "give every performer its own subject id",
        });
      const body: IAutoMovieMotionHumanBody = performer.body;
      let stand: ReturnType<typeof prepareStandPosture> | undefined =
        bodyStand.get(body);
      if (stand === undefined) {
        stand = prepareStandPosture(body);
        bodyStand.set(body, stand);
      }
      let resolveStanding:
        | ReturnType<typeof prepareResolveHumanPosture>
        | undefined = bodyResolve.get(body);
      if (resolveStanding === undefined) {
        resolveStanding = prepareResolveHumanPosture(body);
        bodyResolve.set(body, resolveStanding);
      }
      const person: IAutoMovieMotionHumanSegment.IPerson =
        createHumanPerformancePerson(
          this,
          performer,
          input.seed,
          holds.get(subject) ?? [],
          stand,
          resolveStanding,
        );
      indexed.people.set(subject, people.length);
      people.push(person);
    }
    const stagedGroups:
      | ReturnType<typeof prepareHumanGroupContacts>
      | undefined = input.groupContacts?.length
      ? prepareHumanGroupContacts(people, input.groupContacts)
      : undefined;
    if (stagedGroups !== undefined) {
      for (const warning of stagedGroups.warnings ?? []) recordHumanMotionFinding(this, warning);
      if (!stagedGroups.success)
        for (const error of stagedGroups.errors) recordHumanMotionFinding(this, error);
    }
    // Listed before anything is placed, so a law that reads another
    // person's path can tell a finished chain from one still to be placed,
    // and an action can read what its performer does next.
    const composition: IAutoMovieComposition = input.composition;
    const list = (node: IAutoMovieComposition): void => {
      if (node.type === "at") list(node.part);
      else if (node.type !== "intent") node.parts.forEach(list);
      else {
        const person: IAutoMovieMotionHumanSegment.IPerson | undefined =
          findHumanPerson(this, node.intent.subject);
        if (person === undefined)
          throw refuseMissingHumanPerformer(this, node.intent.subject)
            .locate(readHumanPerformanceWhere(this, node.intent));
        if (node.intent.parameters?.over !== true) person.intended.push(node.intent);
      }
    };
    list(composition);

    // Each prop's displayed frame, prepared once the props, their shared
    // carries and the people stand, before anything reads a frame.
    const placed: readonly ReturnType<
      typeof humanPerformanceHoldPreparePlaced
    >[] = this.props.map(
      ({
        prop,
      }: IAutoMovieMotionHumanPerformanceState.IPropState): ReturnType<
        typeof humanPerformanceHoldPreparePlaced
      > => humanPerformanceHoldPreparePlaced(this, prop.subject),
    );

    // An anchored layer whose window waits for no action has its instants
    // before anything is placed, so actions can be synced to them: they are
    // given to the resolver as one more cue track.
    const anchored: ReturnType<typeof anchorHumanPerformanceLayers> =
      anchorHumanPerformanceLayers(this);
    this.layered = anchored.value;
    this.diagnostics.push(...(anchored.warnings ?? []));
    if (!anchored.success) this.diagnostics.push(...anchored.errors);
    this.placement = options?.placement;
    try {
      this.schedule = resolveHumanPerformanceSchedule(
        this,
        input,
        this.meetingIndex,
        composition,
      );
    } finally {
      this.placement = undefined;
    }
    for (const person of this.people) humanPerformanceOverlaysValidate(person, this);
    // A production's rules (a sport's fouls, a scene's constraints) judge the
    // placed schedule before any contact is resolved: an illegal performance is
    // refused outright, the way an undeclared cut is, instead of being shown.
    const violations: IAutoMovieCheckLegality.IViolation[] =
      input.rules === undefined
        ? []
        : AutoMovieEngineSchedule.checkLegality(this.schedule, input.rules);
    if (violations.length !== 0)
      recordHumanRefusal(this,
        createHumanMotionAbort({
          kind: "rule",
          axis: "rules",
          value: violations.map(
            (v: IAutoMovieCheckLegality.IViolation): string => v.rule,
          ),
          reason: `the performance breaks its rules: ${violations
            .map(
              (v: IAutoMovieCheckLegality.IViolation): string =>
                `${v.rule} at entry ${v.entry}: ${v.detail}`,
            )
            .join("; ")}`,
          fix: "change the entries named so that each rule holds, or leave the rule out of the performance",
        }),
      );
    // The schedule gives every instant, so each layer is prepared over its
    // window, in the order given.
    for (const { subject, layers } of this.layered) {
      const person: IAutoMovieMotionHumanSegment.IPerson =
        readHumanPerformancePerson(this, subject);
      const preparedLayers: IAutoMovieMotionHumanSegment.ILayered[] = [];
      for (const { source } of layers) {
        try {
          const prepared: ReturnType<typeof prepareHumanLayerWindow> =
            prepareHumanLayerWindow(this, person, source);
          this.diagnostics.push(...(prepared.warnings ?? []));
          if (prepared.success) preparedLayers.push(prepared.value);
          else this.diagnostics.push(...prepared.errors);
        } catch (error) {
          if (!(isHumanMotionAbort(error))) throw error;
          recordHumanRefusal(this, error);
        }
      }
      person.layers = preparedLayers;
      composeHumanPerson(person);
    }
    // A linked wear binds its wearer's limbs from where the schedule puts it.
    try {
      humanPerformanceBondsAttach(this);
    } catch (error) {
      if (!(isHumanMotionAbort(error))) throw error;
      recordHumanRefusal(this, error);
    }
    let strikes: IAutoMovieMotionHumanPerformanceState.IStrike[] = [];
    try {
      strikes = arrestHumanStrikes(this);
    } catch (error) {
      if (!(isHumanMotionAbort(error))) throw error;
      recordHumanRefusal(this, error);
    }
    this.strikes = strikes;
    this.resolving = false;
    for (const entry of this.schedule.entries) {
      const person: IAutoMovieMotionHumanSegment.IPerson =
        readHumanPerformancePerson(this, entry.subject);
      const placed: IHumanActionIndex | undefined =
        indexed.actions.get(person);
      const segment: IAutoMovieMotionHumanSegment | undefined = (
        this.riding[entry.index] === true ? placed?.overlays : placed?.segments
      )?.get(entry.index);
      if (segment !== undefined)
        segment.end = this.clipped[entry.index] ?? entry.end;
    }
    for (const person of this.people) {
      person.entered = prepareFindSettledHumanSegment(person.segments);
      const idle: IAutoMovieMotionHumanSegment.IIdle | undefined = prepareHumanLivingIdle(person);
      if (idle !== undefined) person.idle = idle;
    }
    this.end = this.schedule.end;
    this.settle = (): void => {
      for (const state of this.props) {
        const admission: IAutoMovieResult<null, IAutoMovieMotionError> | undefined = state.driven?.admit();
        for (const warning of admission?.warnings ?? []) recordHumanMotionFinding(this, warning);
        if (admission?.success === false)
          for (const finding of admission.errors) recordHumanMotionFinding(this, finding);
      }
      // Every action ends where it is placed, so the props' drives are known.
      const settlement: ReturnType<typeof prepareHumanObjectSettlement> = prepareHumanObjectSettlement(this);
      for (const warning of settlement.warnings ?? []) recordHumanMotionFinding(this, warning);
      if (!settlement.success)
        for (const finding of settlement.errors) recordHumanMotionFinding(this, finding);
      settlement.value();
      const sharedCarry: ReturnType<typeof admitHumanSharedCarry> =
        admitHumanSharedCarry(this);
      for (const warning of sharedCarry.warnings ?? []) recordHumanMotionFinding(this, warning);
      if (!sharedCarry.success)
        for (const error of sharedCarry.errors) recordHumanMotionFinding(this, error);

      // Everything is resolved: every record a read evaluates is solved once
      // here, so every later read is a pure function of its film second.
      try {
        this.hits = prepareHumanPerformance(this);
      } catch (error) {
        if (!(isHumanMotionAbort(error))) throw error;
        recordHumanRefusal(this, error);
        this.hits = [];
      }
      if (stagedGroups !== undefined) {
        const placed: ReturnType<typeof stagedGroups.value> = stagedGroups.value();
        for (const warning of placed.warnings ?? []) recordHumanMotionFinding(this, warning);
        if (!placed.success)
          for (const error of placed.errors) recordHumanMotionFinding(this, error);
        this.groupContacts = placed.value;
      }
    };
    if (options?.provisional !== true) this.finalize();
  }

  /**
   * Run final prop, segment, hit, soft-body and group-contact settlement once
   * on the winning state.
   */
  public finalize(): void {
    const run: (() => void) | undefined = this.settle;
    if (run === undefined) return;
    this.settle = undefined;
    run();
  }
}
