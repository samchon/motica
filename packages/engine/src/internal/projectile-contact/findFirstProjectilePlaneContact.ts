import type {
  IAutoMovieMotionInterval,
  IAutoMovieResult,
  IAutoMovieProjectileFirstContact,
} from "@automovie/interface";

import type { AutoMovieEngineMotionBallistic } from "../../motion/AutoMovieEngineMotionBallistic";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { AutoMovieEnginePhysicalProjectile } from "../../physics/AutoMovieEnginePhysicalProjectile";
import {
  addMotionKeyFractions,
  compareMotionKeyFractions,
  divideMotionKeyFractions,
  multiplyMotionKeyFractions,
  roundMotionKeyFraction,
  scaleMotionKeyFraction,
  subtractMotionKeyFractions,
  toMotionKeyFraction,
  type IMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import { addScaled, length } from "../vectors/vector3";
import type { IFirstProjectilePlaneContactPlaneCandidate } from "./IFirstProjectilePlaneContactPlaneCandidate";
import type { IFirstProjectilePlaneContactPlaneCrossing } from "./IFirstProjectilePlaneContactPlaneCrossing";
import type { IFirstProjectilePlaneContactPlaneGap } from "./IFirstProjectilePlaneContactPlaneGap";
import type { IFirstProjectilePlaneContactPlaneTrajectory } from "./IFirstProjectilePlaneContactPlaneTrajectory";
import { enteringPlaneRoot } from "./enteringPlaneRoot";
import { planeFirstProjectilePlaneContactGap } from "./planeFirstProjectilePlaneContactGap";
import { planeFirstProjectilePlaneContactVector } from "./planeFirstProjectilePlaneContactVector";
import { rationalPlaneRoot } from "./rationalPlaneRoot";
import { refusePlaneContact } from "./refusePlaneContact";
import { samePlaneGap } from "./samePlaneGap";
import { valueFirstProjectilePlaneContactAt } from "./valueFirstProjectilePlaneContactAt";

/**
 * Find the first contact of a prepared point or sphere with fixed planes.
 *
 * Pass colliders from {@link planeCollider}. Project the trajectory onto
 * each stored unit normal and solve its signed gap. The query reports initial overlap
 * or touch and retains isolated representable tangencies. An opening
 * departure at an already resolved touch suppresses just that episode.
 * A `resolution` refusal means the first witness or its order is unproved.
 * A successful null means the owned window has no fresh contact.
 */
export function findFirstProjectilePlaneContact(
  flight: AutoMovieEngineMotionBallistic.IFlightLeg,
  colliders: readonly IAutoMovieProjectileFirstContact.ICollider[],
  options: AutoMovieEnginePhysicalProjectile.IPlaneContactOptions,
):
  | IAutoMovieResult.ISuccess<AutoMovieEnginePhysicalProjectile.IPlaneContact | null, never>
  | IKernelRefusal<AutoMovieEnginePhysicalProjectile.PlaneContactRefusal> {
  const { start, end: requested }: IAutoMovieMotionInterval = options.window;
  const end: number = Math.min(requested, flight.interval.end);
  if (start < flight.interval.start || requested < start || start > end)
    return refusePlaneContact(
      "span",
      "window.start",
      start,
      "Search a forward window covered by the leg.",
    );
  const includeEnd: boolean =
    options.includeEnd === true && end === requested;
  const departing: number | undefined = options.departing;
  if (
    departing !== undefined &&
    !(
      Number.isInteger(departing) &&
      departing >= 0 &&
      departing < colliders.length
    )
  )
    return refusePlaneContact(
      "departure",
      "departing",
      departing,
      "Give the input slot of the resolved touch.",
    );
  if (start === end && !includeEnd) return { success: true, value: null };

  const begin: IMotionKeyFraction = toMotionKeyFraction(start);
  const close: IMotionKeyFraction = toMotionKeyFraction(end);
  const radius: IMotionKeyFraction = toMotionKeyFraction(flight.radius);
  const trajectory: IFirstProjectilePlaneContactPlaneTrajectory = {
    origin: planeFirstProjectilePlaneContactVector(flight.origin),
    velocity: planeFirstProjectilePlaneContactVector(flight.velocity),
    gravity: planeFirstProjectilePlaneContactVector(flight.gravity),
  };
  const candidates: IFirstProjectilePlaneContactPlaneCandidate[] = [];
  let first: IFirstProjectilePlaneContactPlaneCandidate | undefined;
  for (let slot: number = 0; slot < colliders.length; ++slot) {
    const { id, plane }: IAutoMovieProjectileFirstContact.ICollider =
      colliders[slot]!;
    if (
      plane === undefined ||
      length(plane.normal) === 0
    )
      return refusePlaneContact(
        "shape",
        `colliders[${slot}]`,
        slot,
        "Bind a fixed plane with a nonzero outward normal.",
      );
    const gap: IFirstProjectilePlaneContactPlaneGap = planeFirstProjectilePlaneContactGap(
      trajectory,
      plane,
      radius,
    );
    const initial: bigint = valueFirstProjectilePlaneContactAt(
      gap,
      begin,
    ).numerator;
    let crossing: IFirstProjectilePlaneContactPlaneCrossing | undefined;
    if (slot === departing && initial <= 0n) {
      const slope: IMotionKeyFraction = addMotionKeyFractions(
        gap.linear,
        scaleMotionKeyFraction(
          multiplyMotionKeyFractions(gap.quadratic, begin),
          2n,
        ),
      );
      if (
        initial < 0n ||
        slope.numerator < 0n ||
        (slope.numerator === 0n && gap.quadratic.numerator <= 0n)
      )
        return refusePlaneContact(
          "departure",
          `colliders[${slot}]`,
          start,
          "Supply an exact initial touch with an opening normal trajectory.",
        );
      if (gap.quadratic.numerator < 0n)
        crossing = rationalPlaneRoot(
          subtractMotionKeyFractions(
            divideMotionKeyFractions(scaleMotionKeyFraction(gap.linear, -1n), gap.quadratic),
            begin,
          ),
          "entry",
          begin,
          close,
          includeEnd,
        );
    } else if (initial <= 0n) {
      crossing = {
        type: initial < 0n ? "overlap" : "touch",
        bracket: { start, end: start },
      };
    } else if (start < end) {
      crossing = enteringPlaneRoot(gap, begin, close, start, end, includeEnd);
    }
    if (crossing === undefined) continue;
    const candidate: IFirstProjectilePlaneContactPlaneCandidate = {
      ...crossing,
      slot,
      id,
      plane,
      gap,
    };
    candidates.push(candidate);
    if (
      first === undefined ||
      candidate.bracket.end < first.bracket.end ||
      (candidate.bracket.end === first.bracket.end &&
        candidate.bracket.start < first.bracket.start)
    )
      first = candidate;
  }
  if (first === undefined) return { success: true, value: null };

  for (const candidate of candidates) {
    if (candidate === first || first.bracket.end < candidate.bracket.start)
      continue;
    if (
      first.bracket.end === candidate.bracket.start &&
      (first.bracket.start < first.bracket.end ||
        candidate.bracket.start < candidate.bracket.end)
    )
      continue;
    if (
      candidate.bracket.start === first.bracket.start &&
      candidate.bracket.end === first.bracket.end &&
      (first.bracket.start === first.bracket.end ||
        samePlaneGap(first.gap, candidate.gap))
    ) {
      if (candidate.slot < first.slot) first = candidate;
      continue;
    }
    return refusePlaneContact(
      "resolution",
      `colliders[${candidate.slot}]`,
      candidate.bracket.end,
      "Separate the first-contact times at binary64 resolution.",
    );
  }
  const time: number = first.bracket.end;
  const gap: IMotionKeyFraction = valueFirstProjectilePlaneContactAt(
    first.gap,
    toMotionKeyFraction(time),
  );
  if (gap.numerator > 0n || (time === end && !includeEnd))
    return refusePlaneContact(
      "resolution",
      `colliders[${first.slot}]`,
      time,
      "Provide scope and geometry with a representable contact witness.",
    );
  const before: AutoMovieEngineMotionBallistic.IFlightLegState =
    flight.at(time);
  const height: IMotionKeyFraction = first.gap.height(before.position);
  if (compareMotionKeyFractions(height, radius) > 0)
    return refusePlaneContact(
      "resolution",
      `colliders[${first.slot}]`,
      time,
      "Use geometry whose sampled state preserves contact at the witness second.",
    );
  const distance: number = roundMotionKeyFraction(height);
  return {
    success: true,
    value: {
      type: first.type,
      time,
      bracket: first.bracket,
      collider: first.slot,
      id: first.id,
      before,
      witness: {
        distance,
        point: addScaled(before.position, first.plane.normal, -distance),
        normal: { ...first.plane.normal },
      },
    },
  };
}
