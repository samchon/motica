import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewParameter,
} from "@automovie/engine";
import type {
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { AutoMovieHumanNativeControlLaw } from "../../../generation/AutoMovieHumanNativeControlLaw";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Preserve an original scalar interval through native shared-jet quintic interpolation, or bind a junction.
 *
 * A junction is a binding, never an overwrite: the original's value and station 2-jet at its station must equal the changed source's
 * within {@link JUNCTION_AGREEMENT} of the outline's extent, or it is refused with both readings. An admitted junction then holds the
 * original's reading at its knot, which that tolerance keeps from bending the wall. A junction written over a disagreeing changed
 * source spans only the gap to the nearest changed knot, so a step of δ there makes a second derivative of about 5.8 δ / gap²:
 * 0.9 mm across f1's 1 mm source stations made a -3.5 /mm ridge at the bust site. An interval's two ends are not checked this way.
 *
 * @evidence contracts/development/implementation.md#principled-implementation Retains every original knot in the protected interval and its actual parameter2, transferred analytically into the changed source parameter and normalized by its new whole span. Shared endpoint jets preserve the original cubic spans and C2 joins. A junction compares the two sources' value and station jets at its station (transferred parameter jets at a singular endpoint) and refuses a disagreement instead of writing it.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure Original and changed sources are admitted once; one sorted union supplies every explicit native knot jet.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts Reads original scalar functions rather than a loft, refuses unavailable parameter transfer and retains source pole/parameter ownership.
 * @evidence contracts/development/common.md#meaningful-documentation Distinguishes actual source interpolation from held knot values.
 * @evidence contracts/development/implementation.md#efficient-algorithms O(n log n) union ordering plus native O(n) preparation and O(log n) scalar reads; storage is O(n).
 * @evidence contracts/development/implementation.md#reuse-equivalent-work Identical source identity is borrowed only after request/domain admission and actual native parameter/pole-binding equivalence; a different valid junction binding uses the same analytic transfer.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources No source or evaluator is retained beyond the caller-owned result.
 */
export function humanNativeControlLawOutline(
  original: IAutoMovieViewPart.IOutline,
  changed: IAutoMovieViewPart.IOutline,
  request: IProtection,
  originalEnds: IAutoMovieViewOutline.IEnds = {},
  changedEnds: IAutoMovieViewOutline.IEnds = {},
): IAutoMovieViewPart.IOutline {
  const held: readonly [number, number] =
    request.type === "interval"
      ? request.domain
      : [request.station, request.station];
  if (
    request.type !== "junction" && held[1] <= held[0]
  )
    throw new Error(
      "protected source interval/junction must be ordered",
    );
  const oldResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(original, originalEnds);
  const nextResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(changed, changedEnds);
  if (!oldResult.success) throw new Error(humanResultReason(oldResult));
  if (!nextResult.success) throw new Error(humanResultReason(nextResult));
  const old: IAutoMovieViewOutline.IOutline = oldResult.value;
  const next: IAutoMovieViewOutline.IOutline = nextResult.value;
  const sameParameter: boolean =
    old.parameter === undefined
      ? next.parameter === undefined
      : next.parameter !== undefined &&
        (old.parameter.type === "root"
          ? next.parameter.type === "root" &&
            old.parameter.pole === next.parameter.pole &&
            old.parameter.end === next.parameter.end
          : next.parameter.type === "angle" &&
            old.parameter.bottom === next.parameter.bottom &&
            old.parameter.top === next.parameter.top);
  if (request.type === "interval" && !sameParameter)
    throw new Error(
      "exact interval preservation requires the same native polynomial parameter; use an explicit junction for a single boundary2",
    );
  if (
    held[0] < old.domain[0] ||
    held[1] > old.domain[1] ||
    held[0] < next.domain[0] ||
    held[1] > next.domain[1]
  )
    throw new Error("protected interval leaves an original source domain");
  if (original === changed && sameParameter) return original;
  const span: number =
    AutoMovieEngineViewParameter.at(
      next.parameter,
      Math.max(next.domain[1], held[1]),
    ) -
    AutoMovieEngineViewParameter.at(
      next.parameter,
      Math.min(next.domain[0], held[0]),
    );
  if (Math.abs(span) === Infinity || span <= 0)
    throw new Error("changed native source span is not representable");

  // A junction binds a boundary the changed source already holds; it never writes a different value over it. Station is the one
  // parameter both sources share, so the two readings are compared as value, slope per mm and second derivative per mm squared. At
  // a singular parameter endpoint, where no station jet exists, the original's parameter jet is transferred into the changed parameter.
  if (request.type === "junction") {
    const station: number = request.station;
    const boundResult = AutoMovieEngineViewOutlineRead.at(old, station);
    const freeResult = AutoMovieEngineViewOutlineRead.at(next, station);
    const transfer: [number, number] | null =
      AutoMovieEngineViewParameter.transferJet(
        old.parameter,
        next.parameter,
        station,
      );
    if (!boundResult.success || !freeResult.success || transfer === null)
      throw new Error("protected junction parameter2 unavailable at " + station);
    const bound = boundResult.value;
    const free = freeResult.value;
    const boundJet: readonly [number, number] | null = bound.stationJet;
    const freeJet: readonly [number, number] | null = free.stationJet;
    const regular: boolean = boundJet !== null && freeJet !== null;
    const [a, b]: [number, number] = transfer;
    const expected: number[] =
      boundJet !== null && freeJet !== null
        ? [bound.value, boundJet[0], boundJet[1]]
        : [
            bound.value,
            bound.parameterJet[0] * a,
            bound.parameterJet[1] * a * a + bound.parameterJet[0] * b,
          ];
    const actual: number[] =
      boundJet !== null && freeJet !== null
        ? [free.value, freeJet[0], freeJet[1]]
        : [free.value, free.parameterJet[0], free.parameterJet[1]];
    const extent: number = Math.max(
      ...[...old.knots, ...next.knots].map(
        (k: IAutoMovieViewPart.IKnot): number => Math.abs(k.value),
      ),
    );
    const limit: number = JUNCTION_AGREEMENT * extent;
    if (
      !expected.every(
        (x: number, k: number): boolean =>
          Math.abs(x) !== Infinity && Math.abs(x - actual[k]!) <= limit,
      )
    )
      throw new Error(
        `protected junction at ${station} disagrees with the changed source beyond ${limit} (extent ${extent}, ` +
          `${regular ? "station" : "changed-parameter"} derivatives): ` +
          `target value/slope/second ${expected.join("/")} against function ${actual.join("/")}; ` +
          "a junction binds a boundary the changed source already holds and never overwrites it",
      );
  }
  const stations: number[] = [
    ...new Set([
      ...changed.knots.map(
        (k: IAutoMovieViewPart.IKnot): number => k.station,
      ),
      ...(request.type === "interval"
        ? old.knots
            .filter(
              (k: IAutoMovieViewPart.IKnot): boolean =>
                k.station >= held[0] && k.station <= held[1],
            )
            .map((k: IAutoMovieViewPart.IKnot): number => k.station)
        : []),
      ...held,
    ]),
  ].sort((a: number, b: number): number => a - b);
  const knots: IAutoMovieViewPart.IKnot[] = stations.map(
    (station: number): IAutoMovieViewPart.IKnot => {
      const keep: boolean = station >= held[0] && station <= held[1];
      const owner: IAutoMovieViewOutline.IOutline = keep ? old : next;
      const result = AutoMovieEngineViewOutlineRead.at(owner, station);
      const transfer: [number, number] | null =
        AutoMovieEngineViewParameter.transferJet(
          owner.parameter,
          next.parameter,
          station,
        );
      if (!result.success || transfer === null)
        throw new Error(
          "protected source parameter2 unavailable at " + station,
        );
      const read = result.value;
      const [a, b]: [number, number] = transfer;
      const first: number = read.parameterJet[0] * a * span;
      const second: number =
        (read.parameterJet[1] * a * a + read.parameterJet[0] * b) *
        span *
        span;
      if (![read.value, first, second].every((value: number): boolean => Math.abs(value) !== Infinity))
        throw new Error("protected source normalized2 is not representable");
      return {
        site: (keep ? "held." : "new.") + station,
        station,
        value: read.value,
        jet: { first, second },
      };
    },
  );
  return {
    ...changed,
    ...(next.parameter === undefined ? {} : { parameter: next.parameter }),
    knots,
  };
}

type IProtection = AutoMovieHumanNativeControlLaw.IProtection;

/**
 * Share of an outline's extent E (its largest knot magnitude) within which a junction's bound value, station slope (per mm) and station
 * second derivative (per mm squared) must equal the changed source's: E·1e-9, E·1e-9 /mm and E·1e-9 /mm².
 *
 * Basis. The bound jet is written into a knot whose neighbours stand about 1 mm away (f1's source stations), and a value step δ blended
 * over a gap g by the quintic bends the wall by at most (10/√3)·δ/g². At 1e-9 of a 166 mm half-breadth every order adds under 1e-6 /mm,
 * 1e-4 of the wall's own 0.012 to 0.023 /mm (its 43 to 86 mm radii). Both readings are one law read by two owners, so coordinates agree
 * to binary64 rounding, about 1e-13 of E, and an anisotropic tangent angle to its two quintics' truncation between source knots, sixth
 * order in their spacing; the 0.064 mm step (4e-4 of E) that made a -3.9 /mm ridge at f1's underbust site under knot-sampled scaling
 * stands 4e5 above.
 */
const JUNCTION_AGREEMENT: number = 1e-9;
