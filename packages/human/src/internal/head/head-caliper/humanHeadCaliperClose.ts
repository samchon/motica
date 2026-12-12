import {
  AutoMovieEngineIllinois,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieConstructionOutline,
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieConstructionView,
  IAutoMovieHumanHeadLayout,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadMassPartOf } from "../head-mass-part/humanHeadMassPartOf";
import { humanHeadTreeSource } from "../head-tree/humanHeadTreeSource";
import { humanHeadVaultClosing } from "../head-vault/humanHeadVaultClosing";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Close L on the actual posterior cranial source after tragion placement. The
 * domain runs from that retained cranial-base station to the crown; it
 * excludes the neck but is a construction region, not an anatomical boundary
 * equation supplied by the caliper protocol. Numerical roots are candidates,
 * not an interval certificate.
 *
 * @evidence contracts/common.md#principled-implementation BackProfile and natural/shared-jet interpolation are linear in reach at fixed source knots, parameter and explicit-jet pattern. Two actual source records therefore define that family, and the engine reads every candidate and boundary in the same fixed calibration-mm graph.
 * @evidence contracts/common.md#clear-and-simple-design Returns a new layout with closed reach and its updated retained tape proxy, leaving original construction and independent observation to the existing callers.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Refuses an unsupported frame, changed partition/parameter/jet pattern, nonlinear range admission or failed distance query rather than sampling a replacement or selecting a named point as the maximum.
 * @evidence contracts/common.md#meaningful-documentation States the chosen domain, linear-family premise, fixed-chart verification, numerical boundary and zero-reach bracketing member that is never emitted as a part.
 * @evidence contracts/performance.md#efficient-algorithms Two source preparations precede the existing bounded bracket and at most64 bracketed Illinois trials on one dimension, followed by the actual maximum-distance residual admission.
 * @evidence contracts/performance.md#reuse-equivalent-work The bracket and solve share the same canonical basis and target; final composition builds and lofts the result once.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns only a caller-owned layout; temporary source families have no global registry or cache.
 */
export function humanHeadCaliperClose(
  plan: IAutoMovieHumanHeadLayout,
  bottom?: number,
  faceExponent?: number,
): IAutoMovieHumanHeadLayout {
  if (
    plan.reach <= 0 || plan.length <= 0
  )
    throw new Error(
      "Cranial caliper needs positive initial reach and public length",
    );
  const base: Source = humanHeadTreeSource(
    humanHeadMassPartOf(plan, faceExponent, bottom),
  );
  const shifted: Source = humanHeadTreeSource(
    humanHeadMassPartOf(
      { ...plan, reach: 2 * plan.reach },
      faceExponent,
      bottom,
    ),
  );
  const first: IAutoMovieViewPart.IOutline = base.part.front.negative;
  const second: IAutoMovieViewPart.IOutline = shifted.part.front.negative;
  if (
    first.range !== undefined ||
    second.range !== undefined ||
    !sameParameter(first.parameter, second.parameter) ||
    first.knots.length !== second.knots.length ||
    first.knots.some((k: IAutoMovieViewPart.IKnot, i: number): boolean => {
      const other: IAutoMovieViewPart.IKnot = second.knots[i]!;
      return (
        k.station !== other.station ||
        k.site !== other.site ||
        (k.jet === undefined) !== (other.jet === undefined) ||
        (k.jet !== undefined &&
          other.jet !== undefined &&
          ((k.jet.first === null) !== (other.jet.first === null) ||
            (k.jet.second === null) !== (other.jet.second === null)))
      );
    })
  )
    throw new Error(
      "Cranial caliper requires its unchanged posterior partition, parameter and explicit-jet pattern without nonlinear range admission",
    );
  const lower: number = named(base.part.front.negative, "tragion");
  const upper: number = first.knots.at(-1)!.station;
  const glabella: number = named(base.part.front.positive, "glabella");
  fixed(base.view);
  const frontResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(base.part.front.positive, {
      top: upper,
    });
  if (!frontResult.success)
    throw new Error(`Cranial glabella source: ${humanResultReason(frontResult)}`);
  const front: IAutoMovieViewOutline.IOutline = frontResult.value;
  const targetValueResult = AutoMovieEngineViewOutlineRead.value(
    front,
    glabella,
  );
  if (!targetValueResult.success)
    throw new Error(`Cranial glabella source: ${humanResultReason(targetValueResult)}`);
  const targetValue = targetValueResult.value;

  const measured: Map<number, number> = new Map();
  function maximum(reach: number): number {
    const previous: number | undefined = measured.get(reach);
    if (previous !== undefined) return previous;
    const share: number = (reach - plan.reach) / plan.reach;
    const curveResult: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(
        {
          ...first,
          knots: first.knots.map(
            (
              k: IAutoMovieViewPart.IKnot,
              i: number,
            ): IAutoMovieViewPart.IKnot => ({
              ...k,
              value: k.value + share * (second.knots[i]!.value - k.value),
              ...(k.jet === undefined
                ? {}
                : {
                    jet: {
                      first:
                        k.jet.first === null
                          ? null
                          : k.jet.first +
                            share *
                              (second.knots[i]!.jet!.first! - k.jet.first),
                      second:
                        k.jet.second === null
                          ? null
                          : k.jet.second +
                            share *
                              (second.knots[i]!.jet!.second! - k.jet.second),
                    },
                  }),
            }),
          ),
        },
        { top: upper },
      );
    if (!curveResult.success)
      throw new Error(`Cranial posterior family: ${humanResultReason(curveResult)}`);
    const curve: IAutoMovieViewOutline.IOutline = curveResult.value;
    const candidatesResult = AutoMovieEngineViewOutline.distanceStations(
      curve,
      glabella,
      targetValue,
      [lower, upper],
    );
    if (!candidatesResult.success)
      throw new Error(`Cranial caliper: ${humanResultReason(candidatesResult)}`);
    const candidates = candidatesResult.value;
    let longest: number = 0;
    for (const station of candidates) {
      const valueResult = AutoMovieEngineViewOutlineRead.value(curve, station);
      if (!valueResult.success)
        throw new Error(`Cranial caliper reading: ${humanResultReason(valueResult)}`);
      const value = valueResult.value;
      longest = Math.max(
        longest,
        Math.hypot(station - glabella, value - targetValue),
      );
    }
    measured.set(reach, longest);
    return longest;
  }
  const lo: number = 0;
  let hi: number = 2 * plan.reach;
  for (let i: number = 0; maximum(hi) < plan.length && i < 64; i++) hi *= 2;
  if (
    Math.abs(hi) === Infinity || maximum(lo) > plan.length || maximum(hi) < plan.length
  )
    throw new Error(
      "Public cranial caliper has no nonnegative reach bracket in the retained family",
    );
  const reach: number | null = AutoMovieEngineIllinois.root(
    (candidate: number): number => maximum(candidate) - plan.length,
    lo,
    hi,
    128 * Number.EPSILON * plan.length,
    64,
  );
  if (reach === null || Math.abs(reach) === Infinity)
    throw new Error(
      "Cranial caliper has no selected posterior-reach root",
    );
  const actual: number = maximum(reach);
  if (
    Math.abs(actual) === Infinity || Math.abs(actual - plan.length) > 128 * Number.EPSILON * Math.max(actual, plan.length)
  )
    throw new Error(
      "Cranial caliper maximum-distance residual failed admission",
    );
  const closed: IAutoMovieHumanHeadLayout = { ...plan, reach };
  closed.vault = humanHeadVaultClosing(closed);
  return closed;
}

/**
 * One actual source and the identical metre declaration that produced it.
 */
type Source = { part: IAutoMovieViewPart; view: IAutoMovieConstructionView };

/**
 * Required runtime source site, not a guessed world-height query.
 */
function named(outline: IAutoMovieViewPart.IOutline, site: string): number {
  const knot: IAutoMovieViewPart.IKnot | undefined = outline.knots.find(
    (k: IAutoMovieViewPart.IKnot): boolean => k.site === site,
  );
  if (knot === undefined)
    throw new Error(`Cranial source has no named ${site} station`);
  return knot.station;
}

/**
 * Verify the actual declaration's fixed graph before interpreting a scalar
 * distance in world space.
 */
function fixed(view: IAutoMovieConstructionView): void {
  const axis: IAutoMovieConstructionView["axis"] = view.axis;
  if (
    axis.type !== "parallel" ||
    axis.u.x !== 1 ||
    axis.u.y !== 0 ||
    axis.u.z !== 0 ||
    axis.v.x !== 0 ||
    axis.v.y !== 0 ||
    axis.v.z !== 1
  )
    throw new Error("Cranial caliper requires the actual fixed X/Z chart");
  const lower: number = view.front.negative.knots.find(
    (k: IAutoMovieConstructionOutline["knots"][number]): boolean =>
      k.site === "tragion",
  )!.station;
  const tail: IAutoMovieConstructionOutline["knots"] =
    axis.origin.x.knots.filter(
      (k: IAutoMovieConstructionOutline["knots"][number]): boolean =>
        k.station >= lower,
    );
  if (
    axis.origin.x.parameter !== undefined ||
    tail[0]?.station !== lower ||
    tail.at(-1)?.station !== view.stations.at(-1) ||
    !tail.every(
      (k: IAutoMovieConstructionOutline["knots"][number]): boolean =>
        k.value === tail[0]!.value &&
        k.jet?.first === 0 &&
        k.jet.second === 0,
    )
  )
    throw new Error(
      "Cranial caliper refuses a moving or unproved constant origin X",
    );
  if (
    axis.origin.y.parameter !== undefined ||
    axis.origin.y.range !== undefined ||
    !axis.origin.y.knots.every(
      (k: IAutoMovieConstructionOutline["knots"][number]): boolean =>
        k.value === k.station && k.jet === undefined,
    )
  )
    throw new Error("Cranial caliper requires identity origin Y");
  if (
    axis.origin.z.parameter !== undefined ||
    !axis.origin.z.knots.every(
      (k: IAutoMovieConstructionOutline["knots"][number]): boolean =>
        k.value === 0 &&
        (k.jet === undefined || (k.jet.first === 0 && k.jet.second === 0)),
    )
  )
    throw new Error("Cranial caliper requires zero origin Z");
}

/** The same outline parameter map: both absent, or one kind with equal fields. */
function sameParameter(
  a: IAutoMovieConstructionOutlineParameter | undefined,
  b: IAutoMovieConstructionOutlineParameter | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.type === "root"
    ? b.type === "root" && a.pole === b.pole && a.end === b.end
    : b.type === "angle" && a.bottom === b.bottom && a.top === b.top;
}
