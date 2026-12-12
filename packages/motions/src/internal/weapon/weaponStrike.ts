import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanStrikingRecord,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanWeapon,
  IAutoMovieMotionWeaponContact,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { prepareCheckHumanReach } from "../reach-placement/prepareCheckHumanReach";
import { prepareHumanReachTrajectoryArmResult } from "../reach-placement/prepareHumanReachTrajectoryArmResult";
import { prepareHumanReachTrajectoryLeg } from "../reach-placement/prepareHumanReachTrajectoryLeg";
import { readHumanReachDistalShare } from "../reach-placement/readHumanReachDistalShare";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { prepareHumanWeaponStrikeTracking } from "../reference-frames/prepareHumanWeaponStrikeTracking";
import { humanWeaponGirthArmRadii } from "../weapon-contact/humanWeaponGirthArmRadii";
import { humanWeaponGirthLegRadii } from "../weapon-contact/humanWeaponGirthLegRadii";
import { ENDS } from "./ENDS";
import { STRAIGHT } from "./STRAIGHT";
import { carries } from "./carries";
import { headed } from "./headed";
import { landing } from "./landing";
import { trackingRefusal } from "./trackingRefusal";
import { weaponOffer } from "./weaponOffer";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A strike: the limb's effector driven onto the target at speed and back,
 * its contact decided by the outcome.
 */
export function weaponStrike<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWeapon.IStrike<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const start: number = props.phases.time(props.start);
  const time: number = props.phases.time(props.time);
  const end: number = props.phases.time(props.end);
  if (time <= start || end <= time)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "start",
      value: `${props.start} ${props.time} ${props.end}`,
      reason: `a strike needs its launch, contact and return in that order (${start}, ${time}, ${end} s)`,
      fix: "name instants with start before time and time before end",
    }]);
  if (props.effector?.type === "head")
    return headed(context, props, props.effector, start, time, end);
  if (props.limb === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "limb",
      value: null,
      feasible: {
        kind: "alternatives",
        values: ["leftArm", "rightArm", "leftLeg", "rightLeg"],
      },
      reason: "a strike with a limb's surface names the limb",
      fix: "name the striking limb, or strike with the head",
    }]);
  if (props.peak === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "peak",
      value: null,
      reason: "a limb strike lands at a share of its effector's peak speed",
      fix: "state the effector's peak speed range, such as a lead straight punch's 6.317 to 7.162 m/s (Liu et al. 2022)",
    }]);
  const range: IAutoMovieMotionHumanVariation.IRange = props.peak;
  const limb: AutoMovieHumanLimb = props.limb;
  const side: AutoMovieHumanSide =
    limb === "leftArm" || limb === "leftLeg" ? "left" : "right";
  const leg: boolean = limb === "leftLeg" || limb === "rightLeg";
  const effector: IAutoMovieMotionHumanEffector =
    props.effector ?? (leg ? { type: "foot", side } : { type: "hand", side });
  if (!carries(leg, side, effector))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "effector",
      value: effector.type,
      feasible: {
        kind: "alternatives",
        values: leg
          ? ["foot", "knee", "shin"]
          : ["hand", "elbow", "forearm", "held"],
      },
      reason: `the ${limb} strikes with its own surfaces, not a ${effector.type}${"side" in effector ? ` on the ${effector.side}` : ""}`,
      fix: `name a surface of the ${limb}`,
    }]);
  if (props.outcome.type === "stop" && effector.type === "held")
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "effector",
      value: effector.type,
      feasible: { kind: "alternatives", values: ["hand", "elbow", "forearm"] },
      reason: "a stopped strike offers its limb's capsules as the weapon, and a held weapon has none yet",
      fix: "use land, whose contact is authored, for a held weapon's blow",
    }]);
  const through: IAutoMovieVector3 = props.through ?? STRAIGHT;
  if (AutoMovieEngineVector3.length(through) === 0 || through.y >= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "through",
      value: `${through.x} ${through.y} ${through.z}`,
      reason: "a strike drives into its target's surface, along the frame's -Y",
      fix: "point the direction into the surface; -Y is straight on",
    }]);
  const outcome: IAutoMovieMotionHumanWeapon.IOutcome = props.outcome;
  if (outcome.type === "feint" && (outcome.share <= 0 || outcome.share >= 1))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "outcome.share",
      value: outcome.share,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "", open: "both" },
      reason: "a feint shows part of a delivery, neither none nor all of it",
      fix: "show part of the delivery, such as 0.4",
    }]);
  if (outcome.type === "miss" && outcome.clearance <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "outcome.clearance",
      value: outcome.clearance,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "m",
        open: "minimum",
      },
      reason: "a miss passes clear of its target by a positive gap",
      fix: "state the gap in metres, such as 0.15 across a face",
    }]);
  const landed: IAutoMovieMotionHumanDefault.IValued | undefined =
    props.impact === undefined
      ? AutoMovieMotionHumanDefaults.value(context, {
          key: leg ? "strike.impactSpeed.leg" : "strike.impactSpeed.arm",
        })
      : undefined;
  const impact: number = props.impact ?? (landed!.value as number);
  if (impact <= 0 || impact > 1)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "impact",
      value: impact,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "", open: "minimum" },
      reason: "the contact speed is a share of the peak above 0 and at most 1",
      fix: "state the share of the peak speed the strike lands at, such as 0.78 for a straight punch or 0.55 for a roundhouse kick",
    }]);

  const tracked: ReturnType<typeof prepareHumanWeaponStrikeTracking> =
    prepareHumanWeaponStrikeTracking(
      context,
      props.target,
      props.tracking,
      start,
      time,
    );
  if (!tracked.success) return tracked;
  const tracking: typeof tracked.value = tracked.value;
  const warnings: IAutoMovieMotionError[] = [...(tracked.warnings ?? [])];
  if (outcome.type === "feint" && tracking?.corrections.length)
    return { ...trackingRefusal("feint", context.offset + start), ...notices() };
  const target: IAutoMovieMotionFrameTarget = tracking?.target ?? props.target;

  // The run toward the contact, on the nominal target: one minimum-jerk
  // unit whose speed has fallen to the impact share at the contact share
  // `u_c` of its time, so its time `T` and length `1.875 D / T = peak` fix
  // the follow-through as the unit's rest past the contact. The
  // follow-through stays within the limb's reach past the contact (its
  // slack there), so a target near full reach lands with a shorter one. The
  // slack is the end joint's, where the goal below lays it with its striking
  // surface on the target (`align: "contact"`).
  const measure: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
    AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb,
      side,
      target,
      effector,
      align: "contact",
    })(time);
  warnings.push(...(measure.warnings ?? []));
  if (!measure.success) return { ...measure, ...notices() };
  const measured: IAutoMovieMotionHumanReach.IMeasured = measure.value;
  const travel: number = measured.travel;
  // The follow-through is judged on the peak read at the skill with no
  // draw, so the refusal never depends on the seed.
  const nominal: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: {
      key: range.key,
      novice: range.novice,
      elite: range.elite,
      unit: range.unit,
      source: range.source,
      ...(range.axis === undefined ? {} : { axis: range.axis }),
    },
  }).value;
  const contact: number = (1 + Math.sqrt(1 - Math.sqrt(impact))) / 2;
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const covered: number = share(contact);
  // A strike that meets its target with an end effector lays the end joint
  // there at the contact, on the body beneath: past the limb's two segments
  // no key can lay it, so it is refused here with the shortfall.
  const segments: number = leg
    ? context.body.measure.thigh + context.body.measure.shank
    : context.body.measure.upperArm + context.body.measure.forearm;
  if (
    (outcome.type === "land" ||
      outcome.type === "stop" ||
      outcome.type === "graze") &&
    readHumanReachDistalShare(effector) === undefined &&
    measured.distance > segments + AutoMovieEngineFilmTolerance.REFINEMENT
  )
    return { ...humanValidationFailure(context, [{
      kind: "reach",
      axis: "target",
      value: measured.distance,
      feasible: { kind: "range", minimum: 0, maximum: segments, unit: "m" },
      reason: `the ${limb} lays its striking surface on the target with its end joint ${(1000 * measured.distance).toFixed(0)} mm from its root at the contact, past its ${(1000 * segments).toFixed(0)} mm`,
      fix: "stage the striker closer, or step in before the strike (AutoMovieMotionHumanGuard.advance)",
    }], time), ...notices() };
  // The follow-through at a peak speed, metres, and the unit's time from it.
  // A target the posture at the contact reaches (the entry's, or the body
  // the parts beneath carry, such as a step in) bounds it by the limb's
  // slack there, no shorter than the contact's own tolerance (the defaults'
  // `contact.point`); a target past the margin but within the segments'
  // length follows through by the unit's own run.
  // An extension or an out-of-range miss stops where the limb's reach ends
  // and follows through within the contact tolerance. A nearby miss keeps
  // its authored clearance from the target. A feint's shown point is also
  // bounded by reach because the body takes no advance for it.
  const capped: boolean =
    (outcome.type === "extend" && measured.slack < 0) ||
    (outcome.type === "miss" && measured.distance > segments);
  const pulled: boolean = capped || outcome.type === "feint";
  const tolerance: IAutoMovieMotionHumanDefault.INumbered | undefined =
    measured.slack > 0 || pulled
      ? AutoMovieMotionHumanDefaults.number(context, { key: "contact.point" })
      : undefined;
  const defaults: readonly IAutoMovieMotionHumanDefault.IUse[] = [
    ...(landed === undefined ? [] : [landed.use]),
    ...(tolerance === undefined ? [] : [tolerance.use]),
  ];
  const room: number =
    measured.slack > 0
      ? Math.max(measured.slack, tolerance!.value)
      : capped
        ? tolerance!.value
        : Infinity;
  const longest: number = (time - start) / (2 * contact);
  const run: number = 1.875 * travel;
  const rest: number = 1 - covered;
  function follow(peak: number): number {
    return Math.min(
      (Math.min(longest, run / (peak * covered)) * peak * rest) / 1.875,
      room,
    );
  }
  const followed: number =
    time +
    (1 - contact) * ((1.875 * follow(nominal)) / (nominal * rest));
  if (followed >= end)
    return { ...humanValidationFailure(context, [{
      kind: "parameter",
      axis: "end",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: followed,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `the follow-through runs until ${followed.toFixed(3)} s, past the return at ${end.toFixed(3)} s`,
      fix: "move the return later",
    }], time), ...notices() };
  const peak: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range });

  // The landing: the aim and one draw of the endpoint scatter over the
  // travel on the tangent plane, with a miss's outward draw on the normal.
  const accurate: ReturnType<typeof AutoMovieMotionHumanVariation.accuracy> =
    AutoMovieMotionHumanVariation.accuracy(context, {
      distance: travel,
      target: 0,
    });
  warnings.push(...(accurate.warnings ?? []));
  if (!accurate.success) return { ...accurate, ...notices() };
  const drawnResult: ReturnType<typeof AutoMovieMotionHumanVariation.offset> =
    AutoMovieMotionHumanVariation.offset(context, {
      key: "weapon.aim",
      deviation: accurate.value.scatter,
      bound: Infinity,
      dimensions: outcome.type === "miss" ? 3 : 2,
    });
  warnings.push(...(drawnResult.warnings ?? []));
  if (!drawnResult.success) return { ...drawnResult, ...notices() };
  const drawn: IAutoMovieMotionHumanVariation.IOffsetted = drawnResult.value;
  const variations: readonly IAutoMovieMotionHumanVariation.IUse[] = [
    peak.use,
    ...accurate.value.uses,
    drawn.use,
    ...(tracking?.variations ?? []),
  ];
  const aim: IAutoMovieMotionHumanWeapon.IAim = props.aim ?? { x: 0, z: 0 };
  // A graze passes one effector width beside the aim: the end segment's
  // girth across, twice its capsule's radius.
  const radii: readonly (readonly [number, number])[] = leg
    ? humanWeaponGirthLegRadii(context.body)
    : humanWeaponGirthArmRadii(context.body);
  const place: IAutoMovieVector3 = landing(
    outcome,
    through,
    travel,
    2 * Math.max(...radii[2]),
    {
      x: aim.x + (outcome.type === "feint" ? 0 : drawn.offset[0]!),
      y: 0,
      z: aim.z + (outcome.type === "feint" ? 0 : drawn.offset[1]!),
    },
    drawn.offset[2] ?? 0,
  );
  // The aim is drawn back along the line from the limb's root until the
  // aligned end joint lies one contact tolerance within reach at the
  // authored instant. An aim inside that limit stays where it is.
  let short: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  if (pulled) {
        const scattered: IAutoMovieMotionFrameTarget = {
          type: "offset",
          of: target,
          transform: { position: place, rotation: IDENTITY },
        };
        const posture: IAutoMovieMotionHumanPosture =
          prepareHumanBeneath(context)(time);
        const approach: ReturnType<typeof prepareHumanReachTrajectoryLeg> = (
          leg ? prepareHumanReachTrajectoryLeg : prepareHumanReachTrajectoryArmResult
        )(context, {
          side,
          goal: { effector, target: scattered, align: "contact", track: "live" },
          shape: "relaxed",
          opening: time,
          contact: time,
          back: 0,
          uses: [],
          variations: [],
        });
        warnings.push(...(approach.warnings ?? []));
        if (!approach.success) return { ...approach, ...notices() };
        const end: IAutoMovieVector3 = approach.value(posture, time).point;
        const checked: IAutoMovieMotionHumanReach.ICheck = prepareCheckHumanReach(
          context.body,
          limb,
        )(posture, end);
        const frame: ReturnType<ReturnType<ReturnType<typeof prepareHumanFrame>>["at"]> = prepareHumanFrame(
          context,
          scattered,
        )().at(time);
        warnings.push(...(frame.warnings ?? []));
        if (!frame.success) return { ...frame, ...notices() };
        short = AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(frame.value.rotation),
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.normalize(
              AutoMovieEngineVector3.subtract(checked.root, end),
            ),
            Math.max(0, checked.distance - checked.length + tolerance!.value),
          ),
        );
  }
  const aimed: IAutoMovieMotionFrameTarget = {
    type: "offset",
    of: target,
    transform: {
      position: AutoMovieEngineVector3.add(place, short),
      rotation: IDENTITY,
    },
  };
  // The striking surface lies on the struck one: the effector's outward +Y
  // faces into the target's, which the aim's offset frame keeps (an offset
  // target would otherwise make the two coincide, the surface's back leading).
  const goal: IAutoMovieMotionHumanEffectorGoal = {
    effector,
    target: aimed,
    align: "contact",
    track: "live",
  };

  // A feint is a reach to the shown point and back, never a strike. Its limb
  // is offered up to the shown point, so a guard in its line holds the fist
  // where it meets it rather than letting it pass through.
  if (outcome.type === "feint") {
    const reached: ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> = leg
      ? AutoMovieMotionHumanReach.leg(context, {
          phases: props.phases,
          side,
          stages: [{ type: "goal", goal, start: props.time }],
          start: props.start,
          back: props.end,
          ...(props.bend === undefined ? {} : { knee: props.bend }),
        })
      : AutoMovieMotionHumanReach.arm(context, {
          phases: props.phases,
          side,
          stages: [{ type: "goal", goal, start: props.time }],
          start: props.start,
          back: props.end,
          ...(props.bend === undefined ? {} : { elbow: props.bend }),
        });
    warnings.push(...(reached.warnings ?? []));
    if (!reached.success) return { ...reached, ...notices() };
    const offer: ReturnType<typeof weaponOffer<Instant>> = weaponOffer(context, {
      phases: props.phases,
      weapon: { type: "limb", limb },
      start: props.start,
      end: props.time,
    });
    warnings.push(...(offer.warnings ?? []));
    if (!offer.success) return { ...offer, ...notices() };
    const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
      reached.value,
      prepareHumanPart({
        events: [{ name: "shown", time }],
        defaults,
        variations,
      }),
      offer.value,
    ]);
    return { ...reached, value, ...notices() };
  }
  const delivered: ReturnType<typeof AutoMovieMotionHumanReach.strike<Instant>> =
    AutoMovieMotionHumanReach.strike(context, {
      phases: props.phases,
      limb,
      side,
      goal,
      drive: { type: "speed", speed: peak.value * impact },
      impact,
      through,
      follow: follow(peak.value),
      ...(tracking?.corrections.length ? { corrections: tracking.corrections } : {}),
      start: props.start,
      time: props.time,
      end: props.end,
      ...(props.bend === undefined ? {} : { bend: props.bend }),
      ...(props.windup === undefined ? {} : { windup: props.windup }),
    });
  warnings.push(...(delivered.warnings ?? []));
  if (!delivered.success) return { ...delivered, ...notices() };
  const path: IAutoMovieMotionHumanPreparedPart = delivered.value;
  // A miss passes its target and an extension meets none: the event at
  // `time` names what happens there instead of a contact.
  const passing: string | undefined =
    outcome.type === "miss"
      ? "passed"
      : outcome.type === "extend"
        ? "extended"
        : undefined;
  const shown: IAutoMovieMotionHumanPreparedPart =
    passing !== undefined
      ? {
          ...path,
          events: path.events.map(
            (event: IAutoMovieMotionEvent): IAutoMovieMotionEvent =>
              event.name === "contact" ? { ...event, name: passing } : event,
          ),
        }
      : path;
  const own: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    defaults,
    variations,
  });
  if (outcome.type !== "stop" && outcome.type !== "extend")
    return { ...delivered, value: joinHumanParts([shown, own]), ...notices() };
  // A stop, and an extension into the air, offer the limb's capsules over the
  // run to the contact and record the strike: the point it planned at the
  // contact and how far the aim lay from the target there. The contact the
  // performance commits reaches this act as `context.stops`; an extension
  // meets one only where a body stands in its line.
  const targetAt: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.target })(time);
  warnings.push(...(targetAt.warnings ?? []));
  if (!targetAt.success) return { ...targetAt, ...notices() };
  const aimFrame: typeof targetAt.value = tracking?.target.transform ?? targetAt.value;
  const aimedPoint: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(aimFrame)(aimed.transform.position);
  const planned: IAutoMovieVector3 = tracking === undefined
    ? aimedPoint
    : AutoMovieEngineVector3.add(aimedPoint, tracking.displacement());
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(planned, targetAt.value.position);
  function record(): IAutoMovieMotionHumanStrikingRecord.IRecord {
    return {
      limb: ENDS[limb],
      offset,
      planned,
      // `Reach.strike` refuses a goal beyond the limb, so the planned
      // contact is reached.
      reached: planned,
      status: "reached",
      stop: (t: number): number | undefined =>
        met !== undefined && met <= t ? met : undefined,
    };
  }
  const offer: ReturnType<typeof weaponOffer<Instant>> = weaponOffer(context, {
    phases: props.phases,
    weapon: { type: "limb", limb },
    start: props.start,
    end: props.time,
    record,
  });
  warnings.push(...(offer.warnings ?? []));
  if (!offer.success) return { ...offer, ...notices() };
  const offered: IAutoMovieMotionHumanPreparedPart = offer.value;
  // The first committed contact on any capsule covered by this offer.
  const met: number | undefined = context.stops?.find(
    (stop: IAutoMovieMotionWeaponContact): boolean =>
      offered.weapons.some(
        (weapon: IAutoMovieMotionHumanPreparedWeapon): boolean =>
          weapon.id === stop.weapon,
      ),
  )?.time;
  return { ...delivered, value: joinHumanParts([shown, own, offered]), ...notices() };

  function notices(): Pick<ReturnType<typeof weaponStrike<Instant>>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}
