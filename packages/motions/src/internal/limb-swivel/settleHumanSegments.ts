import {
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineKeyframeSearch,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionWeaponContact,
  IAutoMovieResult,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { fitHumanSegment } from "../action-placement/fitHumanSegment";
import { prepareFindEnteredHumanSegment } from "../action-placement/prepareFindEnteredHumanSegment";
import { prepareHumanTransition } from "../action-placement/prepareHumanTransition";
import { previewHumanMotion } from "../action-placement/previewHumanMotion";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { HUMAN_ARM_PLANNED_LEAST } from "../arm-pose-planning/HUMAN_ARM_PLANNED_LEAST";
import { humanCarriedGoal } from "../assisted-transitions/humanCarriedGoal";
import { composeHumanPerson } from "../frame-composition/composeHumanPerson";
import { preparePosedHumanFrame } from "../frame-composition/preparePosedHumanFrame";
import { overlays as carryHumanHoldsOverlays } from "../human-contact-windows/carry-human-holds/overlays";
import { carryHumanHolds } from "../human-contact-windows/carryHumanHolds";
import { prepareHumanCarry } from "../human-contact-windows/prepareHumanCarry";
import { haltHumanMotion } from "../human-hit-resolution/haltHumanMotion";
import { recordHumanRefusal } from "../human-refusal-diagnostics/recordHumanRefusal";
import { recordHumanMotionFinding } from "../human-refusal-diagnostics/recordHumanMotionFinding";
import { clearHumanDrivenProps } from "../object-articulation/clearHumanDrivenProps";
import { placeHumanDrivenProps } from "../object-articulation/placeHumanDrivenProps";
import { prepareComposeHumanSegment } from "../part-composition/prepareComposeHumanSegment";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { TrajectoryHumanElbowPathLimb } from "../walk-tempo/TrajectoryHumanElbowPathLimb";
import { prepareTrajectoryHumanElbowPathSeed } from "../walk-tempo/prepareTrajectoryHumanElbowPathSeed";
import { trajectoryHumanElbowPathLaid } from "../walk-tempo/trajectoryHumanElbowPathLaid";
import type { ITrajectoryLimbSwivelKnotsSwivelKnot } from "./ITrajectoryLimbSwivelKnotsSwivelKnot";
import type { TrajectoryLimbSwivelKnotsRates } from "./TrajectoryLimbSwivelKnotsRates";
import {
  prepareTrajectoryLimbSwivelKnotsBetween,
} from "./prepareTrajectoryLimbSwivelKnotsBetween";
import {
  prepareTrajectoryLimbSwivelKnotsRates as trajectoryLimbSwivelKnotsRates,
} from "./prepareTrajectoryLimbSwivelKnotsRates";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/**
 * Solve every placed action once more and its limb fits once, on the action as
 * it is placed and composed: its motion is prepared again on the placed film,
 * told the contacts that stopped it. An action that reads another person is
 * solved after the action it reads, found by the reads themselves
 * (`IPerson.ready`); two that read each other read the first one's motion as it
 * was placed, without its fits. Seed these reads in film order, with the
 * schedule's walk order breaking ties, so a cycle's first action does not
 * depend on the cast array.
 */
export function settleHumanSegments(
  self: Pick<IHumanPerformanceState, "people" | "props" | "strikes" | "index" | "diagnostics">,
): void {
  const { people } = self;
  // The contact sweep is complete. Keep its order without scanning unrelated
  // contacts every time a placed action settles.
  let strikes: Map<IAutoMovieMotionHumanSegment, Strike[]> | undefined;
  for (const strike of self.strikes) {
    const byAction = (strikes ??= new Map());
    const own: Strike[] | undefined = byAction.get(strike.segment);
    if (own === undefined) byAction.set(strike.segment, [strike]);
    else own.push(strike);
  }
  const placed: IPlacedAction[] = [];
  for (const person of people) {
    const begun: boolean[] = [];
    const entered: (t: number) => IAutoMovieMotionHumanSegment | undefined =
      person.entered ?? prepareFindEnteredHumanSegment(person.segments);
    person.ready = (t: number): void => {
      const shown: IAutoMovieMotionHumanSegment | undefined = entered(t);
      if (shown !== undefined) solve(self, person, begun, shown.index, strikes);
    };
    for (const segment of person.segments) placed.push({ person, segment, begun });
  }
  placed.sort(
    (a: IPlacedAction, b: IPlacedAction): number =>
      a.segment.entryTime - b.segment.entryTime ||
      a.segment.entry - b.segment.entry,
  );
  for (const { person, segment, begun } of placed)
    solve(self, person, begun, segment.index, strikes);
  for (const person of people) {
    person.ready = undefined;
    composeHumanPerson(person);
  }
  for (const state of self.props) {
    const result: IAutoMovieResult<null, IAutoMovieMotionError> | undefined = state.driven?.settle();
    for (const warning of result?.warnings ?? []) recordHumanMotionFinding(self, warning);
    if (result?.success === false)
      for (const finding of result.errors) recordHumanMotionFinding(self, finding);
  }
}

/** A scheduled action and the preparation state shared with its predecessors. */
interface IPlacedAction {
  person: IAutoMovieMotionHumanSegment.IPerson;
  segment: IAutoMovieMotionHumanSegment;
  begun: boolean[];
}

/**
 * Solve an action after those before it, unless it is solved or being solved:
 * its motion and its fits, those of the actions laid over its span, the course
 * its carried arms are placed at, the transition into it from what its source
 * now shows, and the holds it leaves. The transition is read on the action
 * composed without it, carries and overlays included.
 */
function solve(
  self: Pick<IHumanPerformanceState, "props" | "index" | "diagnostics">,
  person: IAutoMovieMotionHumanSegment.IPerson,
  begun: boolean[],
  index: number,
  strikes: ReadonlyMap<IAutoMovieMotionHumanSegment, readonly Strike[]> | undefined,
): void {
  if (begun[index] === true) return;
  begun[index] = true;
  if (index > 0) solve(self, person, begun, index - 1, strikes);
  const segment: IAutoMovieMotionHumanSegment = person.segments[index]!;
  let placedInstance: number | undefined;
  const end: number = person.segments[index + 1]?.entryTime ?? Infinity;
  segment.motion = prepareWriter(segment);
  for (const overlay of person.overlays)
    if (overlay.entryTime >= segment.entryTime && overlay.entryTime < end) {
      overlay.motion = prepareWriter(overlay);
    }
  // The person and the action as placed are prepared once. New anchors or a
  // new transition re-run only the last stage, and an installed placement only
  // the stages from its tracks on (`prepareComposeHumanSegment`, after
  // Blender's `deg_graph_flush_updates`).
  const compose: ReturnType<typeof prepareComposeHumanSegment> =
    prepareComposeHumanSegment(person, segment);
  const shown: ReturnType<typeof compose> = compose(segment.motion.tracks);
  segment.composed = shown(segment.transition, segment.anchors);
  let refused: boolean = false;
  placeAnchors();
  if (segment.anchors !== undefined)
    segment.composed = shown(segment.transition, segment.anchors);
  // A redirect or zero-duration blend has no solved offset to replace.
  if (
    segment.transition !== undefined &&
    segment.transition.kind !== "redirect" &&
    segment.transition.duration !== 0
  ) {
    const { source, kind, duration } = segment.transition;
    try {
      segment.transition = prepareHumanTransition(
        person,
        source,
        segment,
        { kind, blend: duration },
      );
      segment.composed = shown(segment.transition, segment.anchors);
    } catch (error) {
      if (!(isHumanMotionAbort(error))) throw error;
      recordHumanRefusal(self, error);
      refused = true;
    }
  }
  const motion: IAutoMovieMotionHumanPrepared = segment.motion;
  let installed: boolean = false;
  const tracks: readonly IAutoMovieMotionHumanPreparedTrack[] = motion.tracks.map(
    (track): IAutoMovieMotionHumanPreparedTrack => {
      if (track.type !== "posture" || track.preparePlaced === undefined)
        return track;
      const result: ReturnType<typeof track.preparePlaced> = track.preparePlaced(person, segment);
      for (const warning of result.warnings ?? []) record(warning);
      if (!result.success) {
        for (const error of result.errors) record(error);
        refused = true;
        return track;
      }
      const placement: typeof result.value = result.value;
      if (placement === undefined) return track;
      installed = true;
      if (placement.read === undefined)
        return { ...track, placed: placement.placed };
      const { prepareRead: _prepareRead, ...complete } = track;
      return { ...complete, read: placement.read, placed: placement.placed };
    },
  );
  if (installed) {
    segment.motion = { ...motion, tracks };
    segment.composed = compose(tracks)(segment.transition, segment.anchors);
  }
  if (carryHumanHoldsOverlays(person, segment)) {
    segment.anchors = undefined;
    placeAnchors();
  }
  function placeAnchors(): void {
    try {
      const settled: ReturnType<typeof anchored> = anchored(person, segment);
      segment.anchors = settled?.value ?? undefined;
      if (settled === undefined) return;
      for (const warning of settled.warnings ?? []) record(warning);
      if (!settled.success) {
        for (const error of settled.errors) record(error);
        refused = true;
      }
    } catch (error: unknown) {
      if (!isHumanMotionAbort(error) || error.structural) throw error;
      recordHumanRefusal(self, error);
      segment.anchors = undefined;
      refused = true;
    }
  }
  function record(finding: IAutoMovieMotionError, action: IAutoMovieMotionHumanSegment = segment): void {
    const instance: number = action === segment ? (placedInstance ??= occurrence(segment)) : occurrence(action);
    const performer: string = person.performer.subject;
    recordHumanMotionFinding(self, {
      ...finding,
      performer,
      act: action.name,
      instance,
      location: { ...finding.location, subject: performer, act: action.name, instance },
    });
  }
  if (refused) {
    const previous: typeof segment.motion.tracks = segment.motion.tracks;
    segment.attempted = true;
    segment.motion = previewHumanMotion(segment.motion);
    clearHumanDrivenProps(self, segment, previous);
    segment.composed = prepareComposeHumanSegment(person, segment)(segment.motion.tracks)(
      segment.transition, segment.anchors,
    );
  }
  person.holds = carryHumanHolds(person, segment);

  function occurrence(action: IAutoMovieMotionHumanSegment): number {
    let instance: number = 1;
    for (const earlier of person.segments)
      if (earlier.entry < action.entry && earlier.id === action.id) ++instance;
    for (const earlier of person.overlays)
      if (earlier.entry < action.entry && earlier.id === action.id) ++instance;
    return instance;
  }

  function prepareWriter(
    action: IAutoMovieMotionHumanSegment,
  ): IAutoMovieMotionHumanPrepared {
    const previousMotion: IAutoMovieMotionHumanPrepared = action.motion;
    let previousTracks: readonly IAutoMovieMotionHumanPreparedTrack[] = previousMotion.tracks;
    try {
      const previous: readonly IAutoMovieMotionHumanPreparedTrack[] = previousMotion.tracks;
      // Prop writers read the provisional motion before the limb fit reads the props.
      const prepared: ReturnType<typeof prepareAgain> = prepareAgain(action, strikes?.get(action));
      for (const warning of prepared.warnings ?? []) recordHumanMotionFinding(self, warning);
      action.motion = prepared.value;
      previousTracks = action.motion.tracks;
      if (!prepared.success) {
        action.attempted = true;
        for (const error of prepared.errors) recordHumanMotionFinding(self, error);
      }
      const placement: ReturnType<typeof placeHumanDrivenProps> = placeHumanDrivenProps(self, action, previous);
      for (const warning of placement.warnings ?? []) recordHumanMotionFinding(self, warning);
      if (!placement.success) {
        for (const finding of placement.errors) recordHumanMotionFinding(self, finding);
        action.attempted = true;
        action.motion = previewHumanMotion(action.motion);
        clearHumanDrivenProps(self, action, previous);
        return action.motion;
      }
      const fitted: ReturnType<typeof fitHumanSegment> = fitHumanSegment(person, action);
      for (const warning of fitted.warnings ?? []) record(warning, action);
      if (fitted.success) return fitted.value;
      for (const finding of fitted.errors) record(finding, action);
      action.attempted = true;
      action.motion = previewHumanMotion(fitted.value);
      clearHumanDrivenProps(self, action, [...previousMotion.tracks, ...previousTracks]);
      return action.motion;
    } catch (error) {
      if (!(isHumanMotionAbort(error))) throw error;
      const instance: number = occurrence(action);
      recordHumanRefusal(self,
        error.locate({
          performer: person.performer.subject,
          act: action.name,
          instance,
        }),
      );
      action.attempted = true;
      action.motion = previewHumanMotion(action.motion);
      clearHumanDrivenProps(self, action, [...previousMotion.tracks, ...previousTracks]);
      return action.motion;
    }
  }
}

type Strike = IAutoMovieMotionHumanPerformanceState.IStrike;

/**
 * An action's motion prepared again on the placed film, told the contacts that
 * stopped it where it takes its stops itself.
 */
function prepareAgain(
  segment: IAutoMovieMotionHumanSegment,
  strikes: readonly Strike[] | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError> {
  if (segment.prepare === undefined) return { success: true, value: segment.motion };
  const contacts: readonly IAutoMovieMotionWeaponContact[] =
    strikes?.map(
      ({
        weapon,
        against,
        time: seconds,
      }: Strike): IAutoMovieMotionWeaponContact => ({
        weapon: weapon.id,
        against,
        time: seconds,
      }),
    ) ?? [];
  const prepared = segment.prepare(contacts);
  return contacts.length === 0 || !prepared.success || segment.attempted === true
    ? prepared
    : { ...prepared, value: haltHumanMotion(prepared.value, contacts) ?? prepared.value };
}

/**
 * The course of an action's carried arms: each fit's swivel and branch on a
 * fixed grid of its clock, `1 / HUMAN_ARM_PLANNED_LEAST` seconds apart, chained
 * from its start. Every anchor is one read of the action with its overlays that
 * continues the one before it; where an arm's admitted arc vanishes between two
 * of them while another elbow path takes the hand's turn, its change of path is
 * planned and the stretch's anchors take the planned arm. None for an action
 * that carries nothing.
 */
function anchored(
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
): IAutoMovieResult<NonNullable<IAutoMovieMotionHumanSegment["anchors"]>, IAutoMovieMotionError, IAutoMovieMotionHumanSegment["anchors"]> | undefined {
  if (person.holds.every(({ carry }) => carry === undefined)) return undefined;
  const { body } = person.performer;
  const { offset: start }: IAutoMovieMotionHumanSegment = segment;
  const { end, events } = segment.motion;
  const spacing: number = 1 / HUMAN_ARM_PLANNED_LEAST;
  const last: number = Math.ceil(end / spacing - 1e-9);
  const times: readonly number[] = Array.from(
    { length: last + 1 },
    (_: unknown, i: number): number =>
      start + Math.min(end, i * spacing),
  );
  const borne: ReturnType<typeof prepareHumanCarry> = prepareHumanCarry(
    person.holds,
    segment,
  );
  if (
    !times.some((t: number): boolean =>
      borne(t).some(
        ({ carry }: IAutoMovieMotionHumanSegment.IHeld): boolean =>
          carry !== undefined,
      ),
    )
  )
    return undefined;
  const { leaf }: IAutoMovieMotionHumanComposed = segment.composed;
  const posed: ReturnType<typeof preparePosedHumanFrame> =
    preparePosedHumanFrame(body);
  const angles: IArms<ReturnType<typeof prepareHumanArmAnglesAngles>> = {
    left: prepareHumanArmAnglesAngles("left"),
    right: prepareHumanArmAnglesAngles("right"),
  };
  const planned: IArms<ReturnType<typeof prepareTrajectoryHumanElbowPathSeed>> =
    {
      left: prepareTrajectoryHumanElbowPathSeed(body, "leftArm"),
      right: prepareTrajectoryHumanElbowPathSeed(body, "rightArm"),
    };

  // The goals a change of elbow path is planned on, read without a
  // continuation.
  function goals(t: number): IAutoMovieMotionHumanPosture {
    const limbs: IAutoMovieMotionHumanPosture["limbs"] = {};
    for (const { side, carry } of borne(t))
      if (carry !== undefined)
        limbs[side === "left" ? "leftArm" : "rightArm"] =
          humanCarriedGoal(carry);
    return { ...leaf(t).posture, limbs };
  }
  function read(
    t: number,
    fits: IAutoMovieMotionHumanComposed.IFits | undefined,
    placed?: AutoMovieHumanLimb,
  ): IAutoMovieMotionHumanComposed.IShown {
    return leaf(
      t,
      fits === undefined
        ? undefined
        : {
            fits,
            tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
            ...(placed === undefined ? {} : { placed }),
          },
    );
  }
  const laid: ReturnType<typeof trajectoryHumanElbowPathLaid<IAutoMovieMotionHumanComposed.IShown>> =
    trajectoryHumanElbowPathLaid<IAutoMovieMotionHumanComposed.IShown>({
      body,
      times,
      instants: events.map(
        (event: IAutoMovieMotionEvent): number =>
          start + event.time,
      ),
      posture: goals,
      first: (): IAutoMovieMotionHumanComposed.IShown =>
        read(times[0]!, undefined),
      next: (
        k: number,
        before: IAutoMovieMotionHumanComposed.IShown,
      ): IAutoMovieMotionHumanComposed.IShown => read(times[k]!, before.fits),
      arm: (
        knot: IAutoMovieMotionHumanComposed.IShown,
        _k: number,
        limb: TrajectoryHumanElbowPathLimb,
      ): IAutoMovieMotionHumanArmAngles.IAngles =>
        (limb === "leftArm" ? angles.left : angles.right)(posed(knot.posture)),
      seed: (
        knot: IAutoMovieMotionHumanComposed.IShown,
        limb: TrajectoryHumanElbowPathLimb,
      ): IAutoMovieSwivelSeed | undefined => seedOf(knot.fits, limb),
      planned: (
        k: number,
        before: IAutoMovieMotionHumanComposed.IShown,
        limb: TrajectoryHumanElbowPathLimb,
        arm: IAutoMovieMotionHumanArmTrajectory.IPlayed,
      ): IAutoMovieMotionHumanComposed.IShown => {
        const t: number = times[k]!;
        const seed: IAutoMovieSwivelSeed | null = (
          limb === "leftArm" ? planned.left : planned.right
        )(goals(t), arm);

        // The anchor is the same read as every anchor, the planned arm placed
        // at the plan's seed in closed form, and the other arm continuing its
        // own fit from the anchor before.
        const shown: IAutoMovieMotionHumanComposed.IShown = read(
          t,
          seeded(before.fits, limb, seed),
          limb,
        );
        return { ...shown, fits: seeded(shown.fits, limb, seed) };
      },
    });
  const knots: readonly IAutoMovieMotionHumanComposed.IShown[] = laid.value;
  // Only the selected knots count. A trial path the solver replaced may
  // have missed a carry that the retained branch satisfies.
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  function collect(fits: IAutoMovieMotionHumanComposed.IFits): void {
    const { admission, over, without }: IAutoMovieMotionHumanComposed.IFits = fits;
    if (admission?.warnings !== undefined) warnings.push(...admission.warnings);
    if (admission?.success === false) errors.push(...admission.errors);
    if (over !== undefined) collect(over);
    if (without !== undefined) collect(without);
  }
  for (const knot of knots) collect(knot.fits);
  if (laid.warnings !== undefined) warnings.push(...laid.warnings);
  if (!laid.success) return {
    success: false, value: undefined, errors: [...errors, ...laid.errors], warnings,
  };
  const value: ReturnType<typeof prepareAnchors> = prepareAnchors(
    times,
    knots.map(
      ({
        fits,
      }: IAutoMovieMotionHumanComposed.IShown): IAutoMovieMotionHumanComposed.IFits =>
        fits,
    ),
  );
  const notes: Pick<NonNullable<ReturnType<typeof anchored>>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value, ...notes }
    : { success: false, value, errors, ...notes };
}

/**
 * A carried arm's seed among a read's fits, the stage that shows it first.
 */
function seedOf(
  fits: IAutoMovieMotionHumanComposed.IFits | undefined,
  limb: TrajectoryHumanElbowPathLimb,
): IAutoMovieSwivelSeed | undefined {
  return fits === undefined
    ? undefined
    : (fits.carried[limb] ??
        seedOf(fits.over, limb) ??
        seedOf(fits.without, limb));
}

/**
 * A read's fits with a carried arm's seed set wherever it is fitted.
 */
function seeded(
  fits: IAutoMovieMotionHumanComposed.IFits,
  limb: TrajectoryHumanElbowPathLimb,
  seed: IAutoMovieSwivelSeed | null,
): IAutoMovieMotionHumanComposed.IFits {
  const { carried, over, without }: IAutoMovieMotionHumanComposed.IFits = fits;
  return {
    ...fits,
    ...(carried[limb] === undefined
      ? {}
      : { carried: { ...carried, [limb]: seed } }),
    ...(over === undefined ? {} : { over: seeded(over, limb, seed) }),
    ...(without === undefined ? {} : { without: seeded(without, limb, seed) }),
  };
}

/**
 * The anchors' course, stage by stage. An arm both anchors around a second fit
 * on one branch lies on the minimum-jerk path through its run of anchors; any
 * other takes the nearer anchor's seed, the other's where only it fits the arm.
 */
function prepareAnchors(
  times: readonly number[],
  fits: readonly (IAutoMovieMotionHumanComposed.IFits | undefined)[],
): (t: number) => IAutoMovieMotionHumanComposed.IAnchors {
  const carried: (
    t: number,
  ) => IAutoMovieMotionHumanResolveHumanPosture.INear = prepareCarried(
    times,
    fits,
  );
  const over: ReturnType<typeof prepareInner> = prepareInner(
    times,
    fits.map(
      (
        one: IAutoMovieMotionHumanComposed.IFits | undefined,
      ): IAutoMovieMotionHumanComposed.IFits | undefined => one?.over,
    ),
  );
  const without: ReturnType<typeof prepareInner> = prepareInner(
    times,
    fits.map(
      (
        one: IAutoMovieMotionHumanComposed.IFits | undefined,
      ): IAutoMovieMotionHumanComposed.IFits | undefined => one?.without,
    ),
  );
  return (t: number): IAutoMovieMotionHumanComposed.IAnchors => ({
    carried: carried(t),
    ...(over === undefined ? {} : { over: over(t) }),
    ...(without === undefined ? {} : { without: without(t) }),
  });
}

/**
 * A stage's anchors; none where no anchor has the stage.
 */
function prepareInner(
  times: readonly number[],
  fits: readonly (IAutoMovieMotionHumanComposed.IFits | undefined)[],
): ReturnType<typeof prepareAnchors> | undefined {
  return fits.every(
    (one: IAutoMovieMotionHumanComposed.IFits | undefined): boolean =>
      one === undefined,
  )
    ? undefined
    : prepareAnchors(times, fits);
}

/**
 * One stage's carried arms, each placed at its seed.
 */
function prepareCarried(
  times: readonly number[],
  fits: readonly (IAutoMovieMotionHumanComposed.IFits | undefined)[],
): (t: number) => IAutoMovieMotionHumanResolveHumanPosture.INear {
  const left: ReturnType<typeof prepareArm> = prepareArm(
    times,
    fits,
    "leftArm",
  );
  const right: ReturnType<typeof prepareArm> = prepareArm(
    times,
    fits,
    "rightArm",
  );
  return (t: number): IAutoMovieMotionHumanResolveHumanPosture.INear => {
    const leftArm: IAutoMovieSwivelNear | undefined = left(t);
    const rightArm: IAutoMovieSwivelNear | undefined = right(t);
    return {
      ...(leftArm === undefined ? {} : { leftArm }),
      ...(rightArm === undefined ? {} : { rightArm }),
    };
  };
}

/**
 * One carried arm's seed at a second; none where neither anchor around it fits
 * the arm.
 */
function prepareArm(
  times: readonly number[],
  fits: readonly (IAutoMovieMotionHumanComposed.IFits | undefined)[],
  limb: TrajectoryHumanElbowPathLimb,
): (t: number) => IAutoMovieSwivelNear | undefined {
  const seeds: readonly (IAutoMovieSwivelSeed | undefined)[] = fits.map(
    (
      one: IAutoMovieMotionHumanComposed.IFits | undefined,
    ): IAutoMovieSwivelSeed | undefined => one?.carried[limb] ?? undefined,
  );
  if (
    seeds.every(
      (seed: IAutoMovieSwivelSeed | undefined): boolean => seed === undefined,
    )
  )
    return (): undefined => undefined;
  const knots: readonly ITrajectoryLimbSwivelKnotsSwivelKnot[] = seeds.map(
    (
      seed: IAutoMovieSwivelSeed | undefined,
      i: number,
    ): ITrajectoryLimbSwivelKnotsSwivelKnot => ({
      time: times[i]!,
      seeds: seed === undefined ? {} : { [limb]: seed },
    }),
  );
  const rates: readonly TrajectoryLimbSwivelKnotsRates[] =
    trajectoryLimbSwivelKnotsRates(knots, [limb]);
  const paths: readonly (Path | undefined)[] = seeds
    .slice(1)
    .map((next: IAutoMovieSwivelSeed | undefined, i: number): Path | undefined =>
      next !== undefined && seeds[i]?.branch === next.branch
        ? prepareTrajectoryLimbSwivelKnotsBetween(
            knots[i]!,
            knots[i + 1]!,
            rates[i]!,
            rates[i + 1]!,
          )
        : undefined,
    );
  const start: number = times[0]!;
  const last: number = times.length - 1;
  const segment: (t: number) => number =
    times.length < 2
      ? (): number => 0
      : AutoMovieEngineKeyframeSearch.prepareSegment(
          times.length,
          (i: number): number => times[i]!,
          "next",
        );
  return (t: number): IAutoMovieSwivelNear | undefined => {
    // The anchor at or before the second; an anchor second is the start of its
    // interval, so it reads the same path as the seconds around it.
    const clamped: number = Math.min(times[last]!, Math.max(start, t));
    const k: number = segment(clamped);
    const path: Path | undefined = paths[k];
    const next: number = Math.min(last, k + 1);
    const nearer: boolean =
      next === k || (clamped - times[k]!) / (times[next]! - times[k]!) < 0.5;
    const seed: IAutoMovieSwivelSeed | undefined =
      path === undefined
        ? nearer
          ? (seeds[k] ?? seeds[next])
          : (seeds[next] ?? seeds[k])
        : path(clamped)[limb];
    return seed === undefined
      ? undefined
      : {
          ...seed,
          tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
          prescribed: true,
        };
  };
}

/**
 * The arms' seeds between two anchors.
 */
type Path = ReturnType<typeof prepareTrajectoryLimbSwivelKnotsBetween>;

/**
 * A value for each arm.
 */
interface IArms<T> {
  /** The left arm's. */
  left: T;

  /** The right arm's. */
  right: T;
}
