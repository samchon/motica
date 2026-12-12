import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieRigidTransform,
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanBodyFitFit } from "../body-fit/prepareHumanBodyFitFit";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { turnHumanPosture } from "../body-kinematics/turnHumanPosture";
import { prepareReadHumanFoot } from "../foot-support/prepareReadHumanFoot";
import { prepareHumanLegGoalAt } from "../leg-placement/prepareHumanLegGoalAt";
import { HUMAN_LIMB_ORDER_OWNERS } from "../limb-chain-placement/HUMAN_LIMB_ORDER_OWNERS";
import { humanLimbOrderOwner } from "../limb-chain-placement/humanLimbOrderOwner";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { DOWN as INWARD } from "../reference-frames/DOWN";
import { UP } from "../reference-frames/UP";
import { ZERO } from "../reference-frames/ZERO";
import type { IHumanKeyedSelfSupport } from "./IHumanKeyedSelfSupport";
import type { IHumanKeyedSupportContact } from "./IHumanKeyedSupportContact";
import type { IPrepareHumanKeyedSupportFlight as IFlight } from "./IPrepareHumanKeyedSupportFlight";
import type { IPrepareHumanKeyedSupportGoal as IGoal } from "./IPrepareHumanKeyedSupportGoal";
import type { IPrepareHumanKeyedSupportKey as IKey } from "./IPrepareHumanKeyedSupportKey";
import type { IPrepareHumanKeyedSupportPreferred as IPreferred } from "./IPrepareHumanKeyedSupportPreferred";
import type { IPrepareHumanKeyedSupportSwing as ISwing } from "./IPrepareHumanKeyedSupportSwing";
import { PREPARE_HUMAN_KEYED_SUPPORT_SITE_MM as SITE_MM } from "./PREPARE_HUMAN_KEYED_SUPPORT_SITE_MM";
import { orderHumanKeyedSelfSupports } from "./orderHumanKeyedSelfSupports";
import { prepareHumanKeyedSelfSupport } from "./prepareHumanKeyedSelfSupport";
import { prepareHumanKeyedSelfSupportTrack } from "./prepareHumanKeyedSelfSupportTrack";
import { prepareHumanKeyedSupportContact } from "./prepareHumanKeyedSupportContact";
import { prepareHumanKeyedSupportContactParameter as parameter } from "./prepareHumanKeyedSupportContactParameter";
import { prepareHumanKeyedSupportFlights as prepareFlights } from "./prepareHumanKeyedSupportFlights";
import { prepareHumanKeyedSupportHand } from "./prepareHumanKeyedSupportHand";
import { prepareHumanKeyedSupportPivot } from "./prepareHumanKeyedSupportPivot";
import { prepareHumanKeyedSupportBearing } from "./prepareHumanKeyedSupportBearing";
import { prepareHumanKeyedSupportRegistration } from "./prepareHumanKeyedSupportRegistration";
import { prepareHumanKeyedSupportPostureAt as postureAt } from "./prepareHumanKeyedSupportPostureAt";
import { prepareHumanKeyedSupportSwings as prepareSwings } from "./prepareHumanKeyedSupportSwings";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanKeyedSupportTracks as tracks } from "./prepareHumanKeyedSupportTracks";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/**
 * Fit the active contacts at authored keys and stance boundaries.
 *
 * Stance windows follow TOWR `d6c6787`, `nodes_variables_phase_based.h`
 * lines 38–49. The existing whole-body solve owns its support equations
 * (Bouyarmane and Kheddar 2010, §§ III–IV). Between keys the shared curve
 * owner interpolates the fitted poses.
 */
export function prepareHumanKeyedSupport<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ISupport<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const end: number = props.phases.end;
  if (end <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "contacts",
      value: end,
      reason: "a supported action needs a positive duration",
      fix: "give the support at least one moving or holding phase",
    }]);
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const keys: IPreferred[] = [];
  let prior: number = -Infinity;
  for (const [i, key] of (props.keys ?? []).entries()) {
    const timing: IAutoMovieResult<number, IAutoMovieMotionError, null> = readHumanValidation(context, () => props.phases.time(key.time));
    if (!timing.success) {
      errors.push(...timing.errors);
      continue;
    }
    const time: number = timing.value;
    if (time < 0 || time > end || time <= prior) {
      errors.push(...parameter(context, `keys[${i}].time`, time,
        "the posture keys must increase inside the action",
        "give each posture a later instant inside the action",
      ).errors);
      continue;
    }
    prior = time;
    keys.push({ ...key, time, name: key.time });
  }
  const contacts: IHumanKeyedSupportContact[] = [];
  for (const [index, contact] of props.contacts.entries()) {
    const prepared: IAutoMovieResult<ReturnType<typeof prepareHumanKeyedSupportContact>, IAutoMovieMotionError, null> = readHumanValidation(context, () =>
      prepareHumanKeyedSupportContact(context, props.phases, contact, index));
    if (prepared.success) warnings.push(...(prepared.value.warnings ?? []));
    if (!prepared.success) errors.push(...prepared.errors);
    else if (!prepared.value.success) errors.push(...prepared.value.errors);
    else contacts.push(prepared.value.value);
  }
  const relativeContacts: IHumanKeyedSelfSupport[] = [];
  for (const [index, contact] of (props.selfContacts ?? []).entries()) {
    const prepared: IAutoMovieResult<ReturnType<typeof prepareHumanKeyedSelfSupport>, IAutoMovieMotionError, null> = readHumanValidation(context, () =>
      prepareHumanKeyedSelfSupport(context, props.phases, contact, index));
    if (prepared.success) warnings.push(...(prepared.value.warnings ?? []));
    if (!prepared.success) errors.push(...prepared.errors);
    else if (!prepared.value.success) errors.push(...prepared.value.errors);
    else relativeContacts.push(prepared.value.value);
  }
  if (errors.length !== 0) return withContactWarnings({ success: false, value: null, errors }, { warnings });
  const ordered: ReturnType<typeof orderHumanKeyedSelfSupports> = orderHumanKeyedSelfSupports(context, relativeContacts);
  if (!ordered.success) return withContactWarnings(ordered, { warnings });
  const selfContacts: readonly IHumanKeyedSelfSupport[] = ordered.value;
  for (const contact of contacts) {
    if (contact.friction === undefined) continue;
    const frame: IAutoMovieRigidTransform | undefined = contact.fixed;
    if (props.balance === "free" || frame === undefined ||
        AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP).y < 1 - 1e-12) {
      errors.push(...humanValidationFailure(context, [{
        kind: "base", axis: `contacts[${contact.index}].friction`, value: contact.friction,
        reason: "only static horizontal supports admit a friction coefficient here",
        fix: "omit the coefficient or use a stationary horizontal support",
      }], contact.start, frame?.position).errors);
    }
  }
  for (const contact of selfContacts) {
    const axis = `selfContacts[${contact.index}]`;
    if (contacts.some((external: IHumanKeyedSupportContact): boolean =>
      external.start <= contact.end && contact.start <= external.end &&
      HUMAN_LIMB_ORDER_OWNERS[humanLimbOrderOwner(external.frame.bone)]?.limb === contact.limb,
    ))
      errors.push(...parameter(context, axis, contact.limb, "the same limb already has an external contact in this window", "give this limb separate times for the two goals", contact.start).errors);
  }
  const boundaries: Set<number> = new Set([0, end]);
  for (const contact of contacts) {
    boundaries.add(contact.start);
    boundaries.add(contact.end);
  }
  const phases: readonly number[] = [...boundaries].sort(
    (a: number, b: number): number => a - b,
  );
  const preparedFlights: ReturnType<typeof prepareFlights> = prepareFlights(
    context,
    props.phases,
    props.flights ?? [],
    contacts,
  );
  if (!preparedFlights.success) return withContactWarnings({ ...preparedFlights, errors: [...errors, ...preparedFlights.errors] }, { warnings });
  warnings.push(...(preparedFlights.warnings ?? []));
  const flights: readonly IFlight[] = preparedFlights.value;
  /** The flight a second lies strictly inside, if any. */
  function flying(time: number): IFlight | undefined {
    return flights.find((flight: IFlight): boolean => flight.start < time && time < flight.end);
  }
  for (let i: number = 1; i < phases.length; ++i) {
    const start: number = phases[i - 1]!;
    // No contact bears through a declared flight.
    if (flights.some((flight: IFlight): boolean => flight.start <= start && start < flight.end))
      continue;
    if (!contacts.some((contact: IHumanKeyedSupportContact): boolean => contact.start <= start && start < contact.end))
      errors.push(...humanValidationFailure(context, [{
        kind: "parameter", axis: "contacts", value: start,
        reason: `no support bears from ${start} s`,
        fix: "keep a support open throughout each transfer, or declare the interval a flight",
      }], start).errors);
  }
  for (const [i, key] of keys.entries()) {
    if (key.stop === true && flying(key.time) !== undefined)
      errors.push(...humanValidationFailure(context, [{
        kind: "parameter", axis: `keys[${i}].stop`, value: true,
        reason: "a body in flight cannot come to rest",
        fix: "let the posture pass inside the flight, or move it to the take-off or the landing",
      }], key.time).errors);
  }
  if (errors.length !== 0) return withContactWarnings({ success: false, value: null, errors }, { warnings });
  // A part that leaves its support for a flight flies with the body; it
  // swings over no gap of its own.
  const crossing: ReturnType<typeof prepareSwings> = prepareSwings(
    contacts,
    keys.map((key: IPreferred): number => key.time),
  );
  if (!crossing.success) return withContactWarnings(crossing, { warnings });
  warnings.push(...(crossing.warnings ?? []));
  const swings: readonly ISwing[] = crossing.value.filter(
    (swing: ISwing): boolean => flying(swing.time) === undefined,
  );
  const held: boolean =
    keys.length === 0 &&
    selfContacts.length === 0 &&
    phases.length === 2 &&
    contacts.every((contact: IHumanKeyedSupportContact): boolean => contact.fixed !== undefined);
  const times: readonly number[] = held
    ? [0]
    : [...new Set([
        ...phases,
        ...selfContacts.flatMap(({ start, end }: IHumanKeyedSelfSupport): number[] => [start, end]),
        ...keys.map((key: IPreferred): number => key.time),
        ...swings.map((swing: ISwing): number => swing.time),
      ])].sort((a: number, b: number): number => a - b);

  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const joints: IAutoMovieMotionHumanPosture["joints"] = {
    ...entry.posture.joints,
  };
  for (const joint of entry.pose.joints)
    joints[joint.bone] = [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0];
  const preferred: IAutoMovieMotionHumanPosture = {
    ...entry.posture,
    limbs: {},
    joints,
  };
  const fit: ReturnType<typeof prepareHumanBodyFitFit> = prepareHumanBodyFitFit(
    { body },
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(
    body,
  );
  const frames: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const centre: (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 = AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
    body.massModel,
  );
  const feet: ReturnType<typeof prepareReadHumanFoot> = prepareReadHumanFoot(
    body,
  );
  const hull: (points: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] = AutoMovieEngineMath.prepareConvexHull2D();
  const legGoals: Record<AutoMovieHumanSide, ReturnType<typeof prepareHumanLegGoalAt>> = {
    left: prepareHumanLegGoalAt(body, "left"),
    right: prepareHumanLegGoalAt(body, "right"),
  };
  const register: ReturnType<typeof prepareHumanKeyedSupportRegistration> =
    prepareHumanKeyedSupportRegistration(resolve, frames);
  const prepareBearing: ReturnType<typeof prepareHumanKeyedSupportBearing> =
    prepareHumanKeyedSupportBearing(body);
  let key: number = 0;
  let stated: IPreferred | undefined;
  const posed: IKey[] = [];
  for (const time of times) {
    const fitted: IAutoMovieResult<ReturnType<typeof fitKey>, IAutoMovieMotionError, null> = readHumanValidation(context, () => fitKey(time), time);
    if (!fitted.success) errors.push(...fitted.errors);
    else if (!fitted.value.success) errors.push(...fitted.value.errors);
    else posed.push(fitted.value.value);
  }
  if (errors.length !== 0) return withContactWarnings({ success: false, value: null, errors }, { warnings });

  function fitKey(time: number): IAutoMovieResult<IKey, IAutoMovieMotionError, null> {
    while (key < keys.length && keys[key]!.time <= time) stated = keys[key++];
    const relative = selfContacts.filter(({ start, end }: IHumanKeyedSelfSupport): boolean => start <= time && time <= end);
    const angles = stated?.time === time ? stated.angles : undefined;
    const aloft = flying(time) !== undefined;
    // In flight no support bears: the joints take the stated posture, and the
    // arc laid below once the take-off and the landing are fitted places the
    // root.
    if (aloft && relative.length === 0 && (angles?.length ?? 0) === 0) {
      const posture: IAutoMovieMotionHumanPosture = stated === undefined
        ? preferred
        : postureAt(preferred, stated.posture, body.measure.stature);
      return {
        success: true,
        value: { time, type: "pass", posture, root: turnHumanPosture(posture), aloft: true },
      };
    }
    const active: readonly IHumanKeyedSupportContact[] = aloft ? [] : contacts.filter(({ start, end }: IHumanKeyedSupportContact): boolean => start <= time && time <= end);
    const settled: IGoal[] = [];
    for (const contact of active) {
      const reading: ReturnType<typeof contact.at> = contact.at(time);
      warnings.push(...(reading.warnings ?? []));
      if (!reading.success) return reading;
      settled.push({ contact, frame: reading.value });
    }
    const lifted: readonly IGoal[] = swings.filter((swing: ISwing): boolean => swing.time === time);
    const goals: readonly IGoal[] = [...settled, ...lifted];
    const targets: readonly IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [
      ...goals.map(({ contact, frame }: IGoal, i: number): IAutoMovieMotionHumanBodyFitTypes.ITarget => ({
        bone: contact.frame.bone,
        point: contact.frame.point,
        goal: ZERO,
        frame,
        ...(i < settled.length && contact.window.kind !== "pivot"
          ? { normal: { local: contact.frame.normal, world: INWARD } }
          : {}),
      })),
      ...relative.map(({ target }: IHumanKeyedSelfSupport): IAutoMovieMotionHumanBodyFitTypes.ITarget => target),
    ];
    const targetAxis = (index: number): string =>
      index < goals.length
        ? `contacts[${goals[index]!.contact.index}].target`
        : `selfContacts[${relative[index - goals.length]!.index}].on`;
    const seed: IAutoMovieMotionHumanPosture = register(
      stated === undefined ? preferred : postureAt(preferred, stated.posture, body.measure.stature),
      settled,
    );
    const balancePoints: ReturnType<typeof prepareBalancePoints> | undefined =
      props.balance === "free" || aloft ? undefined : prepareBalancePoints(settled);
    const result: IAutoMovieMotionHumanBodyFitTypes.IResult = fit(
      { posture: seed, targets, ...(angles === undefined ? {} : { angles }) },
      balancePoints,
    );
    let failed: number = -1;
    let violation: number = 1;
    for (const [i, residual] of result.residuals.entries()) {
      const error: number = Math.max(
        residual.point / SITE_MM,
        residual.turn / AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
      );
      if (error <= violation) continue;
      failed = i;
      violation = error;
    }
    if (failed !== -1) {
      const residual: IAutoMovieMotionHumanBodyFitTypes.IResidual =
        result.residuals[failed]!;
      return humanValidationFailure(context, [{
        kind: "reach", axis: targetAxis(failed), value: residual.point / 1000,
        reason: `the contact misses by ${residual.point.toFixed(1)} mm and turns ${residual.turn.toFixed(1)} degrees at ${time} s`,
        fix: "bring the supports within reach of the same posture and align their normals",
      }], time, goals[failed]?.frame.position);
    }
    if (balancePoints !== undefined) {
      const bones: IAutoMovieResolvedBones = frames(resolve(result.posture).pose);
      const center: IAutoMovieVector3 = centre(bones);
      const outside: number = AutoMovieEngineMath.preparePointHullDistance(
        hull(balancePoints(bones)),
      )(center);
      if (outside > AutoMovieEngineFilmTolerance.REFINEMENT)
        return humanValidationFailure(context, [{
          kind: "base", axis: "balance", value: outside,
          reason: `the centre of mass lies ${outside.toFixed(3)} m outside the support polygon at ${time} s`,
          fix: "widen the supports, adjust the posture, or use free balance",
        }], time, center);
    }
    if (!result.feasible)
      return humanValidationFailure(context, [{
        kind: "reach", axis: (angles?.length ?? 0) > 0 ? `keys[${key - 1}].angles` : targetAxis(0), value: time,
        reason: `no fitted posture retains these contacts within its joint and body-clearance limits at ${time} s`,
        fix: "adjust the posture or bring its supported parts nearer",
      }], time);
    const stop = (stated?.time === time ? stated.stop : undefined) ?? boundaries.has(time);
    return {
      success: true,
      value: {
        time,
        type: stop ? "stop" : "pass",
        posture: result.posture,
        root: turnHumanPosture(result.posture),
        ...(aloft ? { aloft: true } : {}),
      },
    };
  }
  // Each flight's root rides the ballistic arc of standard gravity from where
  // the take-off's fit leaves it to where the landing's fit catches it
  // (OpenStax University Physics, section 4.3, equations 4.19 and 4.22). The
  // take-off, the apex and the landing alone place it: a Hermite span keyed
  // at a parabola's ends and rates is that parabola. The apex stands at
  // `y* = y_s + ẏ_s² / (2 g)` with the launch rate
  // `ẏ_s = (y_e − y_s) / T + g T / 2`, and each keyed rate is read back from
  // the stored heights by energy, `ẏ = ±√(2 g (y* − y))`, rising before the
  // apex and falling after it, so a level span keys no rate and each keyed
  // span of height stays monotone, as velocity keys require. Across the floor
  // gravity fixes no rate of the root, which is not the centre of mass, and
  // the fits at the ends leave its travel as small as noise in a hop in
  // place. So each placing key's horizontal rate is the Fritsch–Butland
  // harmonic mean of its neighbouring secants (Fritsch and Butland 1984,
  // equation 4): the chord's own rate at the apex, a monotone C¹ junction at
  // the take-off and the landing, and zero where the push and the flight run
  // opposite ways.
  const g: number = AutoMovieEngineGravity.STANDARD;
  const keyed: IKey[] = [...posed];
  for (const flight of flights) {
    const off: number = keyed.findIndex((at: IKey): boolean => at.time === flight.start);
    const on: number = keyed.findIndex((at: IKey): boolean => at.time === flight.end);
    const from: IAutoMovieVector3 = keyed[off]!.root.position;
    const to: IAutoMovieVector3 = keyed[on]!.root.position;
    const span: number = flight.end - flight.start;
    const rise: number = (to.y - from.y) / span;
    const launch: number = rise + (g * span) / 2;
    const crest: number = from.y + (launch * launch) / (2 * g);
    const rate = (y: number, rising: boolean): number =>
      (rising ? 1 : -1) * Math.sqrt(Math.max(0, 2 * g * (crest - y)));
    const leaving: number = rate(from.y, launch > 0);
    const landing: number = rate(to.y, rise - (g * span) / 2 > 0);
    keyed[off] = { ...keyed[off]!, flown: { position: from, velocity: { x: 0, y: leaving, z: 0 } } };
    keyed[on] = { ...keyed[on]!, flown: { position: to, velocity: { x: 0, y: landing, z: 0 } } };
    const apex: number = flight.start + leaving / g;
    if (leaving > 0 && landing < 0 && apex < flight.end) {
      const share: number = (apex - flight.start) / span;
      keyed.splice(
        keyed.findIndex((at: IKey): boolean => at.time > apex),
        0,
        {
          ...keyed[off]!,
          time: apex,
          type: "pass",
          rootOnly: true,
          flown: {
            position: {
              x: from.x + (to.x - from.x) * share,
              y: crest,
              z: from.z + (to.z - from.z) * share,
            },
            velocity: ZERO,
          },
        },
      );
    }
  }
  // A landing's absorption and a take-off's push. The root comes onto the
  // floor at the touchdown rate and leaves it at the launch rate, and the
  // keyed span between a landing and the next key on the floor, or a key on
  // the floor and a take-off, holds those rates only if it sinks enough.
  // Where it does not, the root sinks to a bottom at rest between them,
  // keyed on the root alone: a uniform deceleration from the touchdown rate
  // `v` sinks `|v| Δ / 2` over `Δ` (OpenStax University Physics, section 3.4,
  // equation 3.13), and a uniform acceleration into the launch rate the same.
  // A landing followed by a take-off meets at one bottom,
  // `y_a − |v_a| Δ1 / 2 = y_b − v_b Δ2 / 2` with `Δ1 + Δ2 = S`; a lone landing
  // absorbs over at least half its floor span and a lone push likewise. Each
  // span then keys an end rate at most twice its secant, within Fritsch and
  // Carlson's monotone bound of three (Fritsch and Carlson 1980, section 4),
  // and the planted legs, keyed at the bottom, bend to the sunk hips or
  // refuse on their ranges.
  const floor: readonly IKey[] = keyed.filter(
    (at: IKey): boolean => at.aloft !== true && flying(at.time) === undefined,
  );
  const sunk: IKey[] = [];
  // Each bottom's flight: the landing it absorbs, else the take-off it pushes.
  const beside: Map<IKey, IFlight> = new Map();
  for (let i: number = 1; i < floor.length; ++i) {
    const a: IKey = floor[i - 1]!;
    const b: IKey = floor[i]!;
    if (flights.some((flight: IFlight): boolean => flight.start === a.time && flight.end === b.time))
      continue;
    const landed: IFlight | undefined = flights.find((flight: IFlight): boolean => flight.end === a.time);
    const leaving: IFlight | undefined = flights.find((flight: IFlight): boolean => flight.start === b.time);
    const fall: number = landed === undefined ? 0 : Math.max(0, -(a.flown?.velocity.y ?? 0));
    const lift: number = leaving === undefined ? 0 : Math.max(0, b.flown?.velocity.y ?? 0);
    if (fall === 0 && lift === 0) continue;
    const from: IAutoMovieVector3 = a.flown?.position ?? a.root.position;
    const to: IAutoMovieVector3 = b.flown?.position ?? b.root.position;
    const span: number = b.time - a.time;
    let first: number;
    if (fall > 0 && lift > 0) first = (2 * (from.y - to.y) + lift * span) / (fall + lift);
    else if (fall > 0) {
      if (from.y - to.y >= (fall * span) / 2) continue;
      first = Math.max(span / 2, (2 * (from.y - to.y)) / fall);
    } else {
      if (to.y - from.y >= (lift * span) / 2) continue;
      first = span - Math.max(span / 2, (2 * (to.y - from.y)) / lift);
    }
    if (!(first > 0 && first < span)) {
      const flight: IFlight = (landed ?? leaving)!;
      return withContactWarnings(humanValidationFailure(context, [{
        kind: "parameter", axis: `flights[${flight.index}]`, value: [flight.start, flight.end],
        reason: `the floor from ${a.time} s to ${b.time} s is too short to absorb the landing and push into the take-off at their rates`,
        fix: "lengthen the floor between the flights, or lower the flights",
      }], a.time, from), { warnings });
    }
    const share: number = first / span;
    const position: IAutoMovieVector3 = {
      x: from.x + (to.x - from.x) * share,
      y: fall > 0 ? from.y - (fall * first) / 2 : to.y - (lift * (span - first)) / 2,
      z: from.z + (to.z - from.z) * share,
    };
    // The hips are placed on the nearer key's posture, sunk to the bottom.
    const near: IKey = share <= 0.5 ? a : b;
    const bottom: IKey = {
      ...near,
      time: a.time + first,
      type: "pass",
      posture: {
        ...near.posture,
        root: AutoMovieEngineVector3.add(
          near.posture.root,
          AutoMovieEngineVector3.subtract(position, near.root.position),
        ),
      },
      rootOnly: true,
      flown: { position, velocity: ZERO },
    };
    sunk.push(bottom);
    beside.set(bottom, (landed ?? leaving)!);
  }
  for (const bottom of sunk)
    keyed.splice(keyed.findIndex((at: IKey): boolean => at.time > bottom.time), 0, bottom);
  // The keys that place the root, as its position channel keys them.
  const placing: readonly number[] = keyed.flatMap(
    (at: IKey, i: number): number[] => (at.aloft === true ? [] : [i]),
  );
  placing.forEach((i: number, j: number): void => {
    const flown: IKey["flown"] = keyed[i]!.flown;
    if (flown === undefined) return;
    const before: IKey = keyed[placing[j - 1]!]!;
    const after: IKey = keyed[placing[j + 1]!]!;
    const rate = (axis: "x" | "z"): number => {
      const incoming: number =
        (flown.position[axis] - (before.flown?.position ?? before.root.position)[axis]) /
        (keyed[i]!.time - before.time);
      const outgoing: number =
        ((after.flown?.position ?? after.root.position)[axis] - flown.position[axis]) /
        (after.time - keyed[i]!.time);
      return incoming * outgoing > 0
        ? (2 * incoming * outgoing) / (incoming + outgoing)
        : 0;
    };
    keyed[i] = {
      ...keyed[i]!,
      flown: { ...flown, velocity: { x: rate("x"), y: flown.velocity.y, z: rate("z") } },
    };
  });
  const keyedTracks: IAutoMovieResult<ReturnType<typeof tracks>, IAutoMovieMotionError, null> = readHumanValidation(context, () => tracks(keyed, end));
  if (!keyedTracks.success) {
    // Only the arc's vertical rate is held against a stance: inside a flight
    // the parabola's keyed spans are monotone, and the horizontal junctions
    // are feasible by construction. A refused rate is a push or an absorption
    // the keyed root cannot run at the flight's launch or touchdown rate.
    const field: RegExpExecArray | null =
      /^keys\[(\d+)\]\.velocity/.exec(keyedTracks.errors[0]?.axis ?? "");
    const second: number | undefined =
      field === null ? undefined : keyed[placing[Number(field[1])]!]?.time;
    const flight: IFlight | undefined =
      second === undefined
        ? undefined
        : flights.find((at: IFlight): boolean => at.start <= second && second <= at.end);
    if (flight === undefined) return withContactWarnings(keyedTracks, { warnings });
    const landing: boolean = second === flight.end;
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "parameter", axis: `flights[${flight.index}]`, value: [flight.start, flight.end],
      reason: landing
        ? `the root's keyed absorption from the landing at ${flight.end} s cannot start at the flight's touchdown rate`
        : `the root's keyed push into the take-off at ${flight.start} s cannot end at the flight's launch rate`,
      fix: landing
        ? "key the root lower after the landing, by at least a third of the touchdown rate over that span, or shorten the flight"
        : "key the root lower before the take-off, by at least a third of the launch rate over that span, or shorten the flight",
    }], second), { warnings });
  }
  const events: IAutoMovieMotionEvent[] = [
    ...keys.map(({ name, time }: IPreferred): IAutoMovieMotionEvent => ({ name, time })),
    ...contacts.flatMap(({ index, start, end }: IHumanKeyedSupportContact): IAutoMovieMotionEvent[] => [
      { name: `support${index + 1}.start`, time: start },
      { name: `support${index + 1}.end`, time: end },
    ]),
  ];
  function bearingKeys(contact: Pick<IHumanKeyedSupportContact, "start" | "end">): readonly IKey[] {
    return [...posed, ...sunk]
      .filter(({ time }: IKey): boolean => contact.start <= time && time <= contact.end)
      .sort((a: IKey, b: IKey): number => a.time - b.time);
  }
  // Between keys the root and the joints are interpolated, which would slide
  // a planted foot, and each key's fit places the foot only within its site
  // tolerance: each fixed foot support closes its leg on the ankle where its
  // first key set it down, so the foot stays still on its support throughout.
  const planted: IAutoMovieMotionHumanPreparedTrack[] = [];
  const hands: IAutoMovieMotionHumanPreparedTrack[] = [];
  const relativeTracks: IAutoMovieMotionHumanPreparedTrack[] = [];
  function fittedKey(error: IAutoMovieMotionError, keys: readonly IKey[]): IKey | undefined {
    const field: RegExpExecArray | null = /^keys\[(\d+)\]/.exec(error.axis);
    return field === null ? undefined : keys[Number(field[1])];
  }
  function locateTrackFinding(error: IAutoMovieMotionError, time: number): IAutoMovieMotionError {
    const performer: string = error.performer || context.subject;
    return {
      ...error,
      performer,
      location: {
        ...error.location,
        subject: error.location?.subject ?? performer,
        filmTime: error.location?.filmTime ?? context.offset + time,
      },
    };
  }
  for (const contact of contacts) {
    if (!contact.fixed) continue;
    if ((contact.window.kind === "plant" || contact.window.kind === "pivot") &&
        (contact.window.part === "leftFoot" || contact.window.part === "rightFoot")) {
      const side: AutoMovieHumanSide = contact.window.part === "leftFoot" ? "left" : "right";
      const goalAt: ReturnType<typeof prepareHumanLegGoalAt> = legGoals[side];
      const within: readonly IKey[] = bearingKeys(contact);
      const plantedTrack: ReturnType<typeof prepareHumanLimbTrackResult> = contact.window.kind === "pivot"
        ? prepareHumanKeyedSupportPivot(context, contact, within, (key: IKey) => resolve(key.posture).pose, frames)
        : plantFoot();
      function plantFoot(): ReturnType<typeof prepareHumanLimbTrackResult> {
        const foot: IAutoMovieResolvedBone = frames(
          resolve(within[0]!.posture).pose,
        )[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
        return prepareHumanLimbTrackResult({
          body,
          limb: `${side}Leg`,
          start: contact.start,
          end: contact.end,
          command: "AutoMovieMotionHumanBase.support",
          ...(context.work === undefined ? {} : { work: context.work }),
          keys: within.map(({ time, type, posture }: IKey): IHumanLimbKey => ({
            type,
            time,
            goal: {
              ...goalAt(posture, foot.worldPosition, foot.worldRotation, true),
              rotation: foot.worldRotation,
            },
            pose: resolve(posture).pose,
          })),
        });
      }
      warnings.push(...(plantedTrack.warnings ?? []));
      if (plantedTrack.success) planted.push(plantedTrack.value);
      else for (const error of plantedTrack.errors) {
        // A leg that cannot bend to a bottom cannot absorb its flight.
        const bottom: IKey | undefined = fittedKey(error, within);
        const flight: IFlight | undefined = bottom === undefined ? undefined : beside.get(bottom);
        if (bottom === undefined || flight === undefined)
          errors.push(locateTrackFinding(error, bottom?.time ?? contact.start));
        else
          errors.push(...humanValidationFailure(context, [{
            ...error,
            axis: `flights[${flight.index}]`,
            value: [flight.start, flight.end],
            reason: `the ${side} leg cannot bend to the hips sunk to ${bottom.flown!.position.y.toFixed(3)} m at ${bottom.time} s, where the root absorbs the flight's landing or pushes into its take-off`,
            fix: "lengthen the floor beside the flight, or lower the flight",
          }], bottom.time, bottom.flown!.position).errors);
      }
    } else if (
      (contact.window.kind === "bear" || contact.window.kind === "grip") &&
      (contact.window.part === "leftHand" || contact.window.part === "rightHand")
    ) {
      const within: readonly IKey[] = bearingKeys(contact);
      const heldTrack: ReturnType<typeof prepareHumanKeyedSupportHand> = prepareHumanKeyedSupportHand(
        context, contact, within, (key: IKey) => resolve(key.posture).pose, frames,
      );
      warnings.push(...(heldTrack.warnings ?? []));
      if (heldTrack.success) hands.push(heldTrack.value);
      else errors.push(...heldTrack.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
        locateTrackFinding(error, fittedKey(error, within)?.time ?? contact.start)));
    }
  }
  for (const contact of selfContacts) {
    if (contact.start === contact.end) continue;
    const within: readonly IKey[] = bearingKeys(contact);
    const relativeTrack: ReturnType<typeof prepareHumanKeyedSelfSupportTrack> = prepareHumanKeyedSelfSupportTrack(
      context, contact, within, (key: IKey) => resolve(key.posture).pose, frames,
    );
    warnings.push(...(relativeTrack.warnings ?? []));
    if (relativeTrack.success) relativeTracks.push(relativeTrack.value);
    else {
      const axis: string = `selfContacts[${contact.index}].on`;
      errors.push(...relativeTrack.errors.map((error): IAutoMovieMotionError => ({
        ...locateTrackFinding(error, fittedKey(error, within)?.time ?? contact.start), axis, path: axis,
      })));
    }
  }
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, value: null, errors, ...notes };
  return {
    success: true,
    ...notes,
    value: prepareHumanPart({
      tracks: [...keyedTracks.value, ...planted, ...hands, ...relativeTracks],
      contacts: [
        ...contacts.map(({ window }: IHumanKeyedSupportContact) => window),
        ...selfContacts.flatMap(({ window }: IHumanKeyedSelfSupport) => window === undefined ? [] : [window]),
      ],
      events,
      ...(props.ends === undefined ? {} : { ends: { kind: props.ends } }),
    }),
  };

  /** Bind the same support patches for the fit and its admission check. */
  function prepareBalancePoints(
    settled: readonly IGoal[],
  ): (bones: IAutoMovieResolvedBones) => IAutoMovieVector3[] {
    const sides: AutoMovieHumanSide[] = [];
    const points: IAutoMovieVector3[] = [];
    const patches: Array<(bones: IAutoMovieResolvedBones) => readonly IAutoMovieVector3[]> = [];
    for (const goal of settled) {
      const { contact, frame } = goal;
      if (contact.window.kind === "grip") continue;
      if (AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP).y <= 0) continue;
      if (contact.wholeFoot)
        sides.push(contact.window.part === "leftFoot" ? "left" : "right");
      else if (contact.window.part === "leftFoot" || contact.window.part === "rightFoot")
        points.push(frame.position);
      else patches.push(prepareBearing(goal));
    }
    return (bones: IAutoMovieResolvedBones): IAutoMovieVector3[] => [
      ...points,
      ...feet(bones).base(sides),
      ...patches.flatMap((patch) => patch(bones)),
    ];
  }
}
