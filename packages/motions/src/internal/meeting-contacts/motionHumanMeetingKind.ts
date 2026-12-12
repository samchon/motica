import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineText,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionMeetingTiming,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { fitHumanMeetingClasp } from "../collider-placement/fitHumanMeetingClasp";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHandshakeForearm } from "../partner-exchange/readHandshakeForearm";
import { HUMAN_TARGET_DEFAULTS } from "../reference-frames/HUMAN_TARGET_DEFAULTS";
import { prepareHumanTargetGridHeight } from "../target-grid/prepareHumanTargetGridHeight";
import { HUMAN_MEETING_COMFORT } from "./HUMAN_MEETING_COMFORT";
import type { IHumanMeetingKindDeclared } from "./IHumanMeetingKindDeclared";
import type { IHumanMeetingKindMet } from "./IHumanMeetingKindMet";
import type { IHumanMeetingKindPivot } from "./IHumanMeetingKindPivot";
import { humanMeetingKindEdge } from "./humanMeetingKindEdge";
import { humanMeetingKindElevation } from "./humanMeetingKindElevation";
import { humanMeetingKindNormal } from "./humanMeetingKindNormal";
import { prepareHumanMeetingKindDeclared } from "./prepareHumanMeetingKindDeclared";
import { refuseHumanMeetingKind } from "./refuseHumanMeetingKind";

/**
 * The meeting a kind's entry (`AutoMovieMotionHumanMeeting.KINDS`) declares,
 * as the kind the performance's meeting resolves (`motionMeeting`).
 *
 * The place rule is the same for every entry. A hand role pivots its contact
 * about its acting shoulder within an estimated reach to the palm's middle
 * (upper arm, forearm and half the hand), less the entry's contact motion
 * amplitude. A site role pivots about its hips at the site's rest distance
 * from them, as a bow brings the lips down to a hand. The
 * contact lies at the mean of the hand roles' band heights, in the vertical
 * plane through the two pivots, unless there either upper arm rises past
 * RULA's second band (`HUMAN_MEETING_COMFORT`, 45 degrees from hanging)
 * while a height between the band heights keeps both within it: between
 * partners of unequal stature the contact then lies where both upper arms
 * rise equally (`humanMeetingKindElevation`) where that works. An available
 * comfortable band boundary can supply the height otherwise. Between two hand roles it lies where both
 * reach the same share of their arms, the root in [0, 1] of the quadratic
 * `Rb^2 (t^2 L^2 + dya^2) = Ra^2 ((1 - t)^2 L^2 + dyb^2)` along the floor gap
 * `L`; with a site role it lies on that role's sphere, at the horizontal
 * distance `sqrt(Rs^2 - dys^2)` from its hips toward the hand role. A contact
 * beyond a hand role's reach, or a band a site cannot be bent to, is refused
 * with `reach`, the feasible floor gap named.
 *
 * Each role's contact faces as its entry declares: toward the partner along
 * the floor, up, down, or across toward the midline (a right hand's palm
 * toward the body's left). A site faces the partner.
 *
 * Each role's approach is an aimed movement from its hand (or its site) at
 * rest onto the contact, Fitts's law at the entry's width read at the role's
 * own skill (`AutoMovieMotionHumanVariation.accuracy`). The roles are ready
 * and meet when the slower arrives, and part after the dwell: a given hold,
 * or the entry's range read at each role's skill, the longest reading kept.
 * Every reading depends on the roles alone, so the meeting is the same
 * whichever role plans it.
 */
export function motionHumanMeetingKind(
  context: IAutoMovieMotionHumanActionContext,
  entry: IAutoMovieMotionHumanMeeting.IKind,
  props: IAutoMovieMotionHumanMeeting.IShare,
): IAutoMovieResult<IAutoMovieMotionMeetingKind, IAutoMovieMotionError, null> {
  for (const [i, role] of props.roles.entries()) {
      if (
        !entry.roles.some(
          (declared: IAutoMovieMotionHumanMeeting.IKindRole): boolean =>
            declared.name === role.name,
        )
      )
        return refuseHumanMotion({
          kind: "parameter",
          performer: context.subject,
          axis: `roles[${i}].name`,
          value: role.name,
          feasible: {
            kind: "alternatives",
            values: entry.roles.map(
              (declared: IAutoMovieMotionHumanMeeting.IKindRole): string =>
                declared.name,
            ),
          },
          reason: `a ${props.kind} has no role "${role.name}"`,
          fix: "name one of the kind's roles",
        }, context.offset);
  }
  const declared: readonly IHumanMeetingKindDeclared[] = entry.roles.map(
    (role: IAutoMovieMotionHumanMeeting.IKindRole): IHumanMeetingKindDeclared =>
      prepareHumanMeetingKindDeclared(role, sideOf(role.name)),
  );

  function sideOf(name: string): AutoMovieHumanSide {
    return props.roles.find((role) => role.name === name)?.side ?? "right";
  }

  // Where the contact lies, refused beyond a role's reach. A site role is
  // put first, so `a` pivots on its sphere when either does.
  function place(first: IHumanMeetingKindMet, second: IHumanMeetingKindMet): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    const flipped: boolean = second.declared.site;
    const a: IHumanMeetingKindMet = flipped ? second : first;
    const b: IHumanMeetingKindMet = flipped ? first : second;
    if (b.declared.site)
      return refuseHumanMotion({
        kind: "parameter",
        performer: context.subject,
        axis: "roles",
        value: [
          { name: first.role.name, subject: first.role.subject },
          { name: second.role.name, subject: second.role.subject },
        ],
        reason: `the ${props.kind} entry declares no hand contact`,
        fix: "choose a meeting with a hand role or use backToBack for two back sites",
      }, context.offset);
    const ha: number | null = a.declared.band(a.role);
    const hb: number = b.declared.band(b.role)!;
    const pa: IHumanMeetingKindPivot = a.declared.pivot(a.role);
    const pb: IHumanMeetingKindPivot = b.declared.pivot(b.role);
    const gap: IAutoMovieVector3 = {
      x: pb.point.x - pa.point.x,
      y: 0,
      z: pb.point.z - pa.point.z,
    };
    const L: number = AutoMovieEngineVector3.length(gap);
    const bent: boolean = ha === null;
    const reserve: number = entry.amplitude ?? 0;
    const reachA: number = bent ? pa.radius : pa.radius - reserve;
    const reachB: number = pb.radius - reserve;

    // The equal share of both reaches along the floor gap, at a height.
    function share(height: number): number {
      if (L < 1e-9) return 0;
      const dya: number = height - pa.point.y;
      const dyb: number = height - pb.point.y;
      const ra2: number = reachA * reachA;
      const rb2: number = reachB * reachB;
      const L2: number = L * L;
      const qa: number = (rb2 - ra2) * L2;
      const qb: number = 2 * ra2 * L2;
      const qc: number = rb2 * dya * dya - ra2 * (L2 + dyb * dyb);
      let t: number;
      if (Math.abs(qa) <= 1e-12 * qb) t = -qc / qb;
      else {
        const root: number = Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc));
        const plus: number = (-qb + root) / (2 * qa);
        t = plus >= 0 && plus <= 1 ? plus : (-qb - root) / (2 * qa);
      }
      return Math.min(1, Math.max(0, t)) * L;
    }
    function contactAt(height: number, along: number): IAutoMovieVector3 {
      const unit: number = L < 1e-9 ? 0 : along / L;
      return {
        x: pa.point.x + gap.x * unit,
        y: height,
        z: pa.point.z + gap.z * unit,
      };
    }

    // The height: a site role's band; else the mean of the hand roles' band
    // heights, unless an arm leaves the comfortable band there. Try an even
    // elevation first, then a comfortable boundary closer to the mean.
    // The worse angle and band endpoints are symmetric under role reversal.
    function comfortable(lifts: readonly [number, number]): boolean {
      return Math.max(lifts[0], lifts[1]) <= HUMAN_MEETING_COMFORT;
    }
    function height(bandA: number): number {
      const mean: number = (bandA + hb) / 2;
      if (bandA === hb) return mean;
      function forearm(role: IAutoMovieMotionMeetingRole): number {
        return props.kind === "handshake"
          ? readHandshakeForearm(role.body, sideOf(role.name))
          : role.body.measure.forearm + role.body.measure.hand / 2;
      }
      const lowerA: number = forearm(a.role);
      const lowerB: number = forearm(b.role);
      function lift(at: number): readonly [number, number] {
        const contact: IAutoMovieVector3 = contactAt(at, share(at));
        return [
          humanMeetingKindElevation(pa.point, a.role.body.measure.upperArm, lowerA, contact),
          humanMeetingKindElevation(pb.point, b.role.body.measure.upperArm, lowerB, contact),
        ];
      }
      if (comfortable(lift(mean))) return mean;
      const low: number = Math.min(bandA, hb);
      const high: number = Math.max(bandA, hb);
      function difference(at: number): number {
        const [liftA, liftB]: readonly [number, number] = lift(at);
        return liftA - liftB;
      }
      const lowDifference: number = difference(low);
      const highDifference: number = difference(high);
      if ((lowDifference > 0) !== (highDifference > 0) && lowDifference !== 0 && highDifference !== 0) {
        const equal: number = AutoMovieEngineMath.bracketedCrossing({
          f: difference,
          past: (residual: number): boolean =>
            residual > 0 === highDifference > 0,
          low,
          high,
          known: { low: lowDifference, high: highDifference },
          tolerance: AutoMovieEngineFilmTolerance.RIGID,
        }).low;
        if (comfortable(lift(equal))) return equal;
      }
      function discomfort(at: number): number {
        const [first, second] = lift(at);
        return Math.max(first, second) - HUMAN_MEETING_COMFORT;
      }
      if (discomfort(low) <= 0) {
        const boundary = AutoMovieEngineMath.bracketedCrossing({
          f: discomfort, past: (value: number) => value > 0, low, high: mean,
          tolerance: AutoMovieEngineFilmTolerance.RIGID,
        });
        if (discomfort(boundary.low) <= 0) return boundary.low;
      }
      if (discomfort(high) <= 0) {
        const boundary = AutoMovieEngineMath.bracketedCrossing({
          f: discomfort, past: (value: number) => value <= 0, low: mean, high,
          tolerance: AutoMovieEngineFilmTolerance.RIGID,
        });
        if (discomfort(boundary.high) <= 0) return boundary.high;
      }
      return mean;
    }
    const h: number = ha === null ? hb : height(ha);

    const dya: number = h - pa.point.y;
    const dyb: number = h - pb.point.y;
    const ea: number = humanMeetingKindEdge(reachA, dya);
    const eb: number = humanMeetingKindEdge(reachB, dyb);
    const maximum: number =
      Math.abs(dya) > reachA || Math.abs(dyb) > reachB ? 0 : ea + eb;
    let along: number;
    if (bent) {
      // The site's hips bend it to the band at its sphere's floor radius.
      if (Math.abs(dya) > reachA || ea > L)
        return refuseHumanMeetingKind(props.kind, a.role, L, ea, maximum);
      along = ea;
    } else if (L < 1e-9) along = 0;
    else {
      along = share(h);
      if (Math.hypot(along, dya) > reachA + 1e-12)
        return refuseHumanMeetingKind(props.kind, a.role, L, 0, maximum);
    }
    if (Math.hypot(L - along, dyb) > reachB + 1e-12)
      return refuseHumanMeetingKind(props.kind, b.role, L, bent ? ea : 0, maximum);
    return { success: true, value: contactAt(h, along) };
  }

  // A role with what the kind declares of it.
  function met(role: IAutoMovieMotionMeetingRole): IHumanMeetingKindMet {
    return {
      role,
      declared: declared.find(
        ({ name }: IHumanMeetingKindDeclared): boolean => name === role.name,
      )!,
    };
  }
  const heightOf: ReturnType<typeof prepareHumanTargetGridHeight> =
    prepareHumanTargetGridHeight(context.body);
  const contacts: Record<string, IAutoMovieMotionHumanTarget.IDefault> =
    Object.fromEntries(
      entry.roles.map(
        (
          role: IAutoMovieMotionHumanMeeting.IKindRole,
        ): [string, IAutoMovieMotionHumanTarget.IDefault] => [
          role.name,
          role.contact.type === "hand"
            ? {
                ...HUMAN_TARGET_DEFAULTS.ahead,
                height: heightOf(role.contact.height),
              }
            : HUMAN_TARGET_DEFAULTS.ahead,
        ],
      ),
    );
  const value: IAutoMovieMotionMeetingKind = {
    name: `${props.kind}:${props.roles
      .map(
        (role: IAutoMovieMotionHumanMeeting.IShareRole): string =>
          `${role.name}=${role.side}`,
      )
      .sort(AutoMovieEngineText.compareCodeUnits)
      .join(",")}${props.hold === undefined ? "" : `:${props.hold}`}`,
    roles: entry.roles.map(
      (role: IAutoMovieMotionHumanMeeting.IKindRole): string => role.name,
    ),
    contacts,
    surfaces: (
      roles: readonly IAutoMovieMotionMeetingRole[],
    ): IAutoMovieMotionMeetingKind.ISurfaceResult => {
      const first: IHumanMeetingKindMet = met(roles[0]!);
      const second: IHumanMeetingKindMet = met(roles[1]!);
      if (props.kind === "backToBack") {
        const a: IAutoMovieVector3 = first.declared.rest(first.role);
        const b: IAutoMovieVector3 = second.declared.rest(second.role);
        const x: number = (a.x + b.x) / 2;
        const z: number = (a.z + b.z) / 2;
        return { success: true, value: {
          [first.role.name]: {
            point: { x, y: a.y, z },
            normal: humanMeetingKindNormal(first, second),
          },
          [second.role.name]: {
            point: { x, y: b.y, z },
            normal: humanMeetingKindNormal(second, first),
          },
        } };
      }
      const contact: ReturnType<typeof place> = place(first, second);
      if (!contact.success) return contact;
      const point: IAutoMovieVector3 = contact.value;
      const a: IAutoMovieMotionMeetingKind.ISurface = {
        point,
        normal: humanMeetingKindNormal(first, second),
      };
      const b: IAutoMovieMotionMeetingKind.ISurface = {
        point,
        normal: humanMeetingKindNormal(second, first),
      };
      const value: Record<string, IAutoMovieMotionMeetingKind.ISurface> = {
        [first.role.name]: a,
        [second.role.name]: b,
      };
      if (props.kind === "handshake") {
        const sideA: AutoMovieHumanSide = sideOf(first.role.name);
        const sideB: AutoMovieHumanSide = sideOf(second.role.name);
        if (sideA !== sideB)
          return { ...refuseHumanMotion({
            kind: "parameter",
            axis: "roles",
            value: [sideA, sideB],
            reason: "a handshake with medial palms requires both performers to offer the same hand side",
            fix: "choose either both left hands or both right hands",
          }, undefined, point), value };
        const turns: ReturnType<typeof fitHumanMeetingClasp> = fitHumanMeetingClasp(
          { role: first.role, side: sideA, surface: a },
          { role: second.role, side: sideB, surface: b },
          entry.amplitude!,
        );
        if (!turns.success) return { ...turns, value };
        a.turn = turns.value[first.role.name]!;
        b.turn = turns.value[second.role.name]!;
        return { ...turns, value };
      }
      return { ...contact, value };
    },
    timing: (
      role: IAutoMovieMotionMeetingRole,
      world: Readonly<Record<string, IAutoMovieVector3>>,
    ): IAutoMovieResult<IAutoMovieMotionMeetingTiming, IAutoMovieMotionError, null> => {
      const point: IAutoMovieVector3 | undefined = world[role.name];
      const timed: ReturnType<typeof AutoMovieMotionHumanVariation.accuracy> = AutoMovieMotionHumanVariation.accuracy(context, {
        distance:
          point === undefined
            ? 0
            : AutoMovieEngineVector3.distance(
                met(role).declared.rest(role),
                point,
              ),
        target: entry.timing.width,
        ...(role.skill === undefined ? {} : { skill: role.skill }),
      });
      if (!timed.success) return timed;
      const approach: number = timed.value.duration;
      const dwell: number =
        props.hold ??
        AutoMovieMotionHumanVariation.quantity(context, {
          range: entry.timing.dwell.seconds,
          ...(role.skill === undefined ? {} : { skill: role.skill }),
        }).value;
      return { ...timed, value: { ready: approach, stroke: approach, relax: approach + dwell } };
    },
  };
  return { success: true, value };
}
