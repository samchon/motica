import {
  AutoMovieEnginePhysicalProjectile,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPropOutcome,
  IAutoMovieMotionError,
  IAutoMovieProjectile,
  IAutoMovieProjectileContinue,
  IAutoMovieProjectileState,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IResult as IHumanPropSweepResult } from "../../human-performance-reading/human-prop-sweep/IResult";
import { CONTACT_SECOND as HUMAN_PROP_OUTCOME_CONTACT_SECOND } from "./CONTACT_SECOND";
import type { ILegsProps } from "./ILegsProps";
import { UNIFORM as HUMAN_PROP_OUTCOME_UNIFORM } from "./UNIFORM";
import { prepareDecide as humanPropOutcomePrepareDecide } from "./prepareDecide";
import { radius as humanPropOutcomeRadius } from "./radius";
import { shift as humanPropOutcomeShift } from "./shift";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * How a prop's flight goes on after a contact, from its model body's flight
 * data: the outcome of each contact, and the legs that follow the first one.
 *
 * At each contact the body decides, from the data it declares and nothing else:
 *
 * - `stick` where it declares an embedding depth (`contact.embed`): its point
 *   goes that far on along its velocity and it rests there in what it struck,
 *   riding it;
 * - `pass` through a person where it declares a speed loss (`passLoss`): it flies
 *   on through that body, slower by the loss;
 * - `bounce` where it declares a restitution and a friction pair (its
 *   `kineticFriction`, else its static `friction`): Newton's restitution and
 *   Coulomb's impulse limit on its velocity relative to the struck surface,
 *   whose velocity the meeting carries (`AutoMovieEnginePhysicalProjectile.continueFlight`), rolling on at
 *   its rolling resistance (`contact.rolling`) once a rebound would rise less
 *   than its radius off that surface, and coming to rest where it struck when
 *   it declares no rolling resistance. A spherical launch bounces as a ball of
 *   its body's `contact.gyration` (a uniform solid's 2/5 when it declares
 *   none): its spin takes up part of the sliding, so friction stops where its
 *   contact point stops sliding, and the spin a bounce leaves, or the turn of a
 *   roll, is what the next bounce reads;
 * - `roll` along the ground where it declares a rolling resistance and no
 *   restitution to bounce with;
 * - A contact with a friction pair and a measurable radius, but no rebound
 *   coefficient or explicit ground roll, refuses the physical continuation
 *   instead of turning unknown restitution into zero;
 * - Otherwise it stays where it struck, riding it: an outcome the body's data do
 *   not give is never invented.
 *
 * An explicit launch sphere supplies its radius. Otherwise it is the body's
 * least round shape's radius, or half the least extent of its boxes. A body
 * with no measurable shape does not bounce. A roll is swept, while it lasts, as
 * the projectile it is (its rolling deceleration its only acceleration), so it
 * meets what stands on the ground in its way; a body that rebounds and flies is
 * swept again by the flight's one sweep.
 */

/**
 * The legs after a first contact, each swept again until the prop sticks,
 * rests, rolls or the film ends.
 * Parameter props: The prop, the flight that struck, its meeting, the film's
 * seconds left after the launch, the sweep (flight, absolute base, optional
 * passed collider and separately the resolved bounce collider) and the
 * contact record of a meeting. A passed collider is left behind; a bounced
 * collider remains eligible for later entry after certified departure.
 * Returns: The continued legs and findings. If a later contact cannot be
 * admitted, the result retains the legs whose intervals were placed.
 */
export function legs(
  props: ILegsProps,
): IAutoMovieResult<IAutoMovieMotionHumanPropOutcome.ILeg[], IAutoMovieMotionError> {
  const out: IAutoMovieMotionHumanPropOutcome.ILeg[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  function filmSecond(time: number): number | undefined {
    return props.launchTime === undefined ? undefined : props.launchTime + time;
  }
  function complete(): IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPropOutcome.ILeg[], IAutoMovieMotionError> {
    return { success: true, value: out, ...(warnings.length === 0 ? {} : { warnings }) };
  }
  function decline(failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPropOutcome.ILeg[], IAutoMovieMotionError> {
    return { ...failure, value: out, ...(warnings.length === 0 ? {} : { warnings }) };
  }
  if (props.horizon < 0)
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "horizon",
      value: props.horizon,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `prop ${props.prop.subject} needs a nonnegative continuation horizon`,
      fix: "give the seconds remaining after the launch",
    }, props.launchTime));
  if (props.meeting.hit.time < 0)
    return decline(refuseHumanMotion({
      kind: "parameter",
      axis: "contact.time",
      value: props.meeting.hit.time,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `prop ${props.prop.subject} needs a nonnegative first contact time`,
      fix: "supply the contact's seconds after this flight's launch",
    }, props.launchTime));
  if (props.meeting.hit.time >= props.horizon) return complete();
  let projectile: IAutoMovieProjectile = props.projectile;
  let meeting: IAutoMovieMotionHumanPropOutcome.IMeeting = props.meeting;
  let base: number = 0;
  let decided: IAutoMovieProjectileContinue.IOutcome | undefined = props.firstOutcome;
  const size: number | undefined = props.sphereRadius ?? humanPropOutcomeRadius(props.prop);

  // A spherical launch turns as a ball: its spin, none at the release, is
  // what its last bounce left, and the next bounce reads it.
  const gyration: number =
    props.prop.body?.contact?.gyration ?? HUMAN_PROP_OUTCOME_UNIFORM;
  let spin: IAutoMovieVector3 | undefined;
  const decide: ReturnType<typeof humanPropOutcomePrepareDecide> = humanPropOutcomePrepareDecide(
    props.prop,
    size,
  );
  function meet(
    projectile: IAutoMovieProjectile,
    base: number,
    leave?: string,
    departing?: string,
  ): IHumanPropSweepResult {
    const result: ReturnType<ILegsProps["meet"]> = props.meet(
      projectile,
      base,
      leave,
      departing,
    );
    return result !== null && "projectile" in result
      ? result
      : { projectile, meeting: result };
  }
  for (;;) {
    if (decided === undefined || decided.kind === "stick") return complete();
    const outcome: IAutoMovieProjectileContinue.IOutcome =
      decided.kind !== "bounce"
        ? decided
        : {
            ...decided,
            ...(meeting.surface === undefined
              ? {}
              : { surface: meeting.surface }),
            ...(props.sphereRadius === undefined
              ? {}
              : {
                  ball: {
                    radius: props.sphereRadius,
                    gyration,
                    ...(spin === undefined ? {} : { spin }),
                  },
                }),
          };
    const next: IAutoMovieProjectileContinue.ISegment = humanPropOutcomeShift(
      AutoMovieEnginePhysicalProjectile.prepareContinueFlight(
        projectile,
        outcome,
      )(meeting.hit),
      base,
    );
    if (next.kind === "rest") return complete();
    if (next.kind === "roll") {
      // While it lasts a roll is a projectile whose only acceleration is
      // its rolling deceleration against its velocity, exact up to `until`,
      // so the flight's one sweep meets what stands in its way (a keeper's
      // pad, a stick, a person) as it would a flight. The ground it rolls on
      // is left behind; a meeting at or after `until` is not on the roll.
      const speed: number = AutoMovieEngineVector3.length(next.velocity);
      const rolling: IAutoMovieProjectile | undefined =
        speed > 0 && next.start < props.horizon
          ? {
              origin: next.origin,
              velocity: next.velocity,
              gravity: AutoMovieEngineVector3.scale(
                next.velocity,
                -next.deceleration / speed,
              ),
            }
          : undefined;
      const met: IAutoMovieMotionHumanPropOutcome.IMeeting | null =
        rolling === undefined
          ? null
          : meet(rolling, next.start, undefined, meeting.collider).meeting;
      const end: number = met === null ? Infinity : next.start + met.hit.time;
      if (
        met === null ||
        end >= next.end ||
        end <= next.start + HUMAN_PROP_OUTCOME_CONTACT_SECOND
      ) {
        out.push({
          start: next.start,
          segment: next,
          at: AutoMovieEnginePhysicalProjectile.prepareContinued(next),
          end: Infinity,
        });
        return complete();
      }
      const material: ReturnType<typeof decide> = decide(met.struck, filmSecond(end));
      warnings.push(...(material.warnings ?? []));
      out.push({
        start: next.start,
        segment: next,
        at: AutoMovieEnginePhysicalProjectile.prepareContinued(next),
        end,
        ...(material.success ? { contact: props.settle(met, rolling!, next.start, material.value) } : {}),
      });
      if (!material.success) return decline(material);
      // The contact goes on as a flight under the prop's own gravity from
      // the roll's state there, a ball turning as it rolled: its contact
      // point at rest on the ground, `w = n x v / r`.
      const state: IAutoMovieProjectileState =
        AutoMovieEnginePhysicalProjectile.prepareContinued(next)(end);
      if (props.sphereRadius !== undefined)
        spin = AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.cross(
            AutoMovieEngineVector3.normalize(meeting.hit.normal!),
            state.velocity,
          ),
          1 / props.sphereRadius,
        );
      const { flight: _earlier, ...launch }: IAutoMovieProjectile =
        props.projectile;
      projectile = {
        ...launch,
        origin: state.position,
        velocity: state.velocity,
      };
      meeting = { ...met, hit: { ...met.hit, time: 0 } };
      base = end;
      decided = material.value;
      continue;
    }

    // A gravity-return height applies only when acceleration presses inward.
    // Outward or tangent gravity must not attach a departing prop to it.
    const n: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      meeting.hit.normal!,
    );
    const pull: number = Math.max(
      0,
      -AutoMovieEngineVector3.dot(projectile.gravity, n),
    );
    const leaving: IAutoMovieVector3 =
      meeting.surface === undefined
        ? next.projectile.velocity
        : AutoMovieEngineVector3.subtract(
            next.projectile.velocity,
            meeting.surface,
          );
    const rise: number =
      pull > 0
        ? AutoMovieEngineVector3.dot(leaving, n) ** 2 / (2 * pull)
        : Infinity;
    if (outcome.kind === "bounce" && rise < size!) return complete();
    if (next.start >= props.horizon) return complete();
    const { projectile: flown, meeting: met }: IHumanPropSweepResult = meet(
      next.projectile,
      next.start,
      outcome.kind === "pass" ? meeting.collider : undefined,
      outcome.kind === "bounce" ? meeting.collider : undefined,
    );
    const end: number = met === null ? Infinity : next.start + met.hit.time;

    // A contact within the microsecond a hit's second resolves to is the
    // same event, not a later one. Admitting it lets a prop and a surface
    // moving into it trade contacts at ever-shorter intervals that never
    // reach the horizon, each a full sweep.
    if (
      met !== null &&
      (met.hit.time < 0 || end <= next.start + HUMAN_PROP_OUTCOME_CONTACT_SECOND)
    )
      return decline(refuseHumanMotion({
        kind: "parameter",
        axis: "contact.time",
        value: end,
        feasible: {
          kind: "range",
          minimum: next.start + HUMAN_PROP_OUTCOME_CONTACT_SECOND,
          maximum: null,
          unit: "s",
          open: "minimum",
        },
        reason: `prop ${props.prop.subject} contact with ${met.collider} after relative ${met.hit.time} s reaches absolute ${end} s, which does not advance finitely beyond ${next.start} s by more than the ${HUMAN_PROP_OUTCOME_CONTACT_SECOND} s contact resolution`,
        fix: "supply the next strictly later contact; resolve departing or simultaneous contacts before continuing the flight",
      }, filmSecond(end), met.hit.point));
    const segment: IAutoMovieProjectileContinue.ISegment = {
      ...next,
      projectile: flown,
    };
    const leg: IAutoMovieMotionHumanPropOutcome.ILeg = {
      start: next.start,
      segment,
      at: AutoMovieEnginePhysicalProjectile.prepareContinued(segment),
      end,
    };
    if (met === null) {
      out.push(leg);
      return complete();
    }
    const material: ReturnType<typeof decide> = decide(met.struck, filmSecond(end));
    warnings.push(...(material.warnings ?? []));
    out.push({
      ...leg,
      ...(material.success ? { contact: props.settle(met, flown, next.start, material.value) } : {}),
    });
    if (!material.success) return decline(material);

    // A pass keeps the spin it had; a bounce leaves the ball's own.
    spin = next.spin ?? (outcome.kind === "pass" ? spin : undefined);
    projectile = flown;
    meeting = met;
    base = next.start;
    decided = material.value;
  }
}
