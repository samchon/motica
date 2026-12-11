import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { humanHeldHold } from "../held-prop/humanHeldHold";
import { preparePoleVaultLinks } from "../pole-vault/preparePoleVaultLinks";
import { humanCustodyGrip } from "../prop-custody/humanCustodyGrip";
import type { ICustodyBendKey } from "./ICustodyBendKey";
import { ORIGIN } from "./ORIGIN";
import { ZERO } from "./ZERO";
import { custodyBendTrackTimes } from "./custodyBendTrackTimes";
import { prepareHumanBeneathObservation } from "./prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "./prepareLiveHumanFrame";
import { prepareHumanPostureLinkFrame } from "./prepareHumanPostureLinkFrame";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Fit a fixed-length hinged pole between its plant and the displayed top grip.
 *
 * The link tangents and dual-domain turns follow poleVaultBend, Timoshenko
 * and Gere (1961), section 2.7, and Bergou et al. (2008), section 4.1.
 * Fit the discrete chord at the keys, then share the same hinge curves
 * between the articulation drives and the tip's in-hand displacement.
 */
export function prepareCustodyBend<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IBendPole<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { side, prop, phases }: IAutoMovieMotionHumanCustody.IBendPole<Instant> = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  if (end <= start)
    return refuseHumanMotion({
      kind: "parameter", axis: "end", value: end,
      performer: context.subject,
      reason: "a pole bend needs a positive window",
      fix: "end the bend after its start",
    }, context.offset + end);
  const bound: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(prop), start);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const holding: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(
    { ...context, prop: (): IAutoMovieMotionHumanPropReader => reader },
    side,
    prop,
  );
  if (!holding.success) return holding;
  const held: IAutoMovieMotionHumanHeld.IHeld = holding.value;
  const tip: IAutoMovieVector3 | undefined = held.affordances.find(
    (site) => site.id === "tip",
  )?.frame.translation;
  const materialGrip: IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareLocalPoint(held.frame)(ZERO);
  const hinges: IAutoMovieAffordance[] = held.affordances
    .filter((site) => site.kind === "hinge" && site.frame.translation.y < materialGrip.y)
    .sort((a, b) => a.frame.translation.y - b.frame.translation.y);
  if (tip === undefined || hinges.length === 0)
    return refuseHumanMotion({
      kind: "affordance", axis: "prop", value: prop,
      performer: context.subject,
      reason: "the held pole needs a tip and hinges between the tip and the grip",
      fix: "use a hinged vaulting pole held above its bending section",
    }, context.offset + start);

  const length: number = materialGrip.y - tip.y;
  const restChord: number = AutoMovieEngineVector3.distance(tip, materialGrip);
  const ends: readonly number[] = [
    0,
    ...hinges.map((hinge) => hinge.frame.translation.y - tip.y),
    length,
  ];
  const fractions: readonly number[] = ends.slice(1).map(
    (upper, i) => (upper + ends[i]!) / (2 * length),
  );
  const parameter: (ratio: number) => number =
    AutoMovieEngineMath.preparePinnedElasticaParameter();
  const moveMaterial: ReturnType<typeof preparePoleVaultLinks> =
    preparePoleVaultLinks(reader.prop, [tip, materialGrip]);
  function stateOf(travel: readonly number[]): Readonly<Record<string, number>> {
    const state: Record<string, number> = {};
    for (const [index, hinge] of hinges.entries()) state[hinge.id] = travel[index]!;
    return state;
  }
  const observe: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(context);
  function beneath(t: number): IAutoMovieMotionHumanPosture {
    const admitted: ReturnType<typeof observe> = observe(t);
    if (!admitted.success)
      throw new Error("The admitted pole bend lost its supporting posture.", { cause: admitted });
    return admitted.value;
  }
  const wrist: ReturnType<typeof prepareHumanPostureLinkFrame> =
    prepareHumanPostureLinkFrame(context.body, `${side}Hand`);
  const socket: IAutoMovieVector3 = humanHandPrepareOffset(context.body, side, "grip")().point;
  const plant: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, props.plant);
  function grip(posture: IAutoMovieMotionHumanPosture): IAutoMovieRigidTransform {
    const frame: IAutoMovieRigidTransform = wrist(posture);
    return {
      position: AutoMovieEngineRigidTransform.preparePoint(frame)(socket),
      rotation: frame.rotation,
    };
  }

  function turns(m: number): readonly number[] {
    const slope: (fraction: number) => number =
      AutoMovieEngineMath.preparePinnedElasticaSlope(m);
    const angles: readonly number[] = fractions.map(slope);
    return hinges.map((hinge, i) => {
      const turn: number = (angles[i]! - angles[i + 1]!) * 180 / Math.PI;
      return Math.min(hinge.travel ?? Infinity, turn);
    });
  }

  const warnings: IAutoMovieMotionError[] = [...(holding.warnings ?? [])];
  function discreteChord(
    travel: readonly number[],
    time: number,
  ): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const moved: ReturnType<typeof moveMaterial> = moveMaterial(stateOf(travel), context.offset + time);
    warnings.push(...(moved.warnings ?? []));
    if (!moved.success) return { ...moved, warnings };
    const [bottom, top]: IAutoMovieRigidTransform[] = moved.value;
    return { success: true, value: AutoMovieEngineVector3.distance(bottom!.position, top!.position) };
  }

  const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
  function fit(time: number, wanted: number): IAutoMovieResult<ICustodyBendKey, IAutoMovieMotionError, null> {
    if (wanted > restChord + tolerance) return refuse(time, wanted, 0, restChord);
    if (wanted >= restChord - tolerance / 4) {
      const travel: readonly number[] = turns(0);
      const checked: ReturnType<typeof discreteChord> = discreteChord(travel, time);
      return checked.success ? { success: true, value: { time, travel } } : checked;
    }
    // A first-mode elastica covers the pole's admissible short-chord branch.
    // Limit the solve to the first hinge that reaches its declared travel.
    const seed: number = parameter(Math.max(0, wanted / restChord));
    const initial: readonly number[] = turns(seed);
    const estimated: ReturnType<typeof discreteChord> = discreteChord(initial, time);
    if (!estimated.success) return estimated;
    if (Math.abs(estimated.value - wanted) <= tolerance / 4)
      return { success: true, value: { time, travel: initial } };
    const high: number = parameter(0);
    const shortest: readonly number[] = turns(high);
    const measured: ReturnType<typeof discreteChord> = discreteChord(shortest, time);
    if (!measured.success) return measured;
    const minimum: number = measured.value;
    if (wanted < minimum - tolerance) return refuse(time, wanted, minimum, restChord);
    if (wanted <= minimum) return { success: true, value: { time, travel: shortest } };
    let missing: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
    const root: ReturnType<typeof AutoMovieEngineMath.bracketedRootSearch> = AutoMovieEngineMath.bracketedRootSearch(
      (m: number): number | null => {
        if (m === high) return minimum - wanted;
        if (m === seed) return estimated.value - wanted;
        const reading: ReturnType<typeof discreteChord> = discreteChord(turns(m), time);
        if (reading.success) return reading.value - wanted;
        missing = reading;
        return null;
      },
      0,
      high,
      1e-7,
    );
    if (missing !== undefined) return missing;
    if (!root.success) return { ...refuseHumanMotion({
      kind: "reach",
      axis: "plant",
      value: wanted,
      performer: context.subject,
      reason: root.errors[0]!.reason,
      fix: root.errors[0]!.fix,
      source: root.errors[0]!,
    }, context.offset + time), warnings };
    return { success: true, value: { time, travel: turns(root.value) } };
  }

  function chord(time: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    const lower: ReturnType<typeof observe> = observe(time);
    if (lower.warnings !== undefined) warnings.push(...lower.warnings);
    if (!lower.success) return { ...lower, warnings };
    const planted: ReturnType<typeof plant.at> =
      plant.at((): IAutoMovieMotionHumanPosture => lower.value, time);
    warnings.push(...(planted.warnings ?? []));
    return planted.success
      ? { ...planted, value: AutoMovieEngineVector3.distance(planted.value.position, grip(lower.value).position) }
      : { ...planted, warnings };
  }

  const times: readonly number[] = [...new Set([
    start,
    ...[
      ...phases.clock.instants.map(({ time }) => time),
      ...(context.beneath ?? []).flatMap((part) => part.tracks.flatMap(custodyBendTrackTimes)),
    ].filter((time) => start < time && time < end),
    end,
  ])].sort((a, b) => a - b);
  const keys: ICustodyBendKey[] = [];
  const fitted: ICustodyBendKey[] = [];
  for (const time of times) {
    const wanted: ReturnType<typeof chord> = chord(time);
    if (!wanted.success) return wanted;
    const key: ReturnType<typeof fit> = fit(time, wanted.value);
    if (!key.success) return key;
    fitted.push(key.value);
  }
  for (let i: number = 0; i + 1 < fitted.length; ++i) {
    const first: ICustodyBendKey = fitted[i]!;
    keys.push(first);
    const span: ReturnType<typeof refine> = refine(first, fitted[i + 1]!, 0);
    if (!span.success) return span;
  }
  keys.push(fitted.at(-1)!);

  function refine(
    first: ICustodyBendKey,
    last: ICustodyBendKey,
    depth: number,
  ): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
    const time: number = (first.time + last.time) / 2;
    const wanted: ReturnType<typeof chord> = chord(time);
    if (!wanted.success) return wanted;
    const linear: readonly number[] = first.travel.map(
      (value, i) => (value + last.travel[i]!) / 2,
    );
    const middleChord: ReturnType<typeof discreteChord> = discreteChord(linear, time);
    if (!middleChord.success) return middleChord;
    const interpolated: number = middleChord.value;
    if (Math.abs(interpolated - wanted.value) <= tolerance / 2)
      return { success: true, value: undefined };
    if (depth === 12)
      return refuse(time, wanted.value, interpolated - tolerance, interpolated + tolerance);
    const middle: ReturnType<typeof fit> = fit(time, wanted.value);
    if (!middle.success) return middle;
    const earlier: ReturnType<typeof refine> = refine(first, middle.value, depth + 1);
    if (!earlier.success) return earlier;
    keys.push(middle.value);
    return refine(middle.value, last, depth + 1);
  }

  const knots: readonly number[] = keys.map((key) => key.time);
  const after: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    knots.length,
    (index) => knots[index]!,
  );
  const curves: IAutoMovieMotionHumanPreparedDrive[] = hinges.map((hinge: IAutoMovieAffordance, index: number): IAutoMovieMotionHumanPreparedDrive => ({
    prop,
    articulation: hinge.id,
    travel: {
      times: knots,
      width: 1 as const,
      degree: 1 as const,
      coefficients: keys.slice(0, -1).flatMap((key, i) => {
        const next: ICustodyBendKey = keys[i + 1]!;
        const value: number = key.travel[index]!;
        return [value, (next.travel[index]! - value) / (next.time - key.time)];
      }),
    },
  }));
  const unseat: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.inverse(held.frame);
  const filmEnd: number = context.offset + end;
  return { success: true, warnings, value: prepareHumanPart({
    drives: curves,
    contacts: [{
      ...humanCustodyGrip(side, prop, 0, 1),
      inHand(ratio, shown, shownAt): IAutoMovieRigidTransform {
        const t: number = ratio * phases.end;
        if (t < start) return ORIGIN;
        const time: number = Math.min(end, t);
        const hand: IAutoMovieRigidTransform =
          (t <= end ? shown : shownAt?.(filmEnd)) ?? grip(beneath(time));
        const planted: IAutoMovieVector3 = plant.pose(beneath, time).position;
        const i: number = Math.min(keys.length - 2, after(time) - 1);
        const at: number = time - knots[i]!;
        const travel: readonly number[] = curves.map(({ travel }) =>
          travel.coefficients[2 * i]! + at * travel.coefficients[2 * i + 1]!,
        );
        const [bottom, top]: IAutoMovieRigidTransform[] =
          requireHumanValidation(moveMaterial(stateOf(travel), context.offset + time));
        const rest: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(hand.rotation, held.frame.rotation);
        const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          rest, AutoMovieEngineVector3.subtract(top!.position, bottom!.position),
        );
        const target: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(hand.position, planted);
        const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineMath.rotationBetween(axis, target), rest,
        );
        const position: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          planted, AutoMovieEngineQuaternion.rotateVector(rotation, bottom!.position),
        );
        const offset: IAutoMovieRigidTransform =
          AutoMovieEngineRigidTransform.prepareRelative(hand)({ position, rotation });
        return AutoMovieEngineRigidTransform.prepareCompose(offset)(unseat);
      },
    }],
    holds: [humanHeldHold(context, held)],
  }) };

  function refuse(time: number, distance: number, minimum: number, maximum: number): ReturnType<typeof refuseHumanMotion> {
    return { ...refuseHumanMotion({
      kind: "reach",
      axis: "plant",
      value: distance,
      performer: context.subject,
      feasible: { kind: "range", minimum, maximum, unit: "m" },
      reason: `the pole cannot join its plant and grip at ${time} s across ${distance} m`,
      fix: "stage the plant and top hand within the pole's usable chord range",
    }, context.offset + time), warnings };
  }
}
