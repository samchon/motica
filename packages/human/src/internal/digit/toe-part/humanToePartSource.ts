import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionParallelAxis,
  IAutoMovieHumanDigitWalk,
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanToePart,
  IAutoMovieLoftContract,
  IAutoMovieViewParallelAxis,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanConstructionViewLength } from "../../construction/construction-view/humanConstructionViewLength";
import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * Declare the actual plan-affine origin and explicit height source without
 * running any section or loft. Intermediate generating points name stations
 * on that horizontal line and the identical supplied height curve. That
 * vertical original owns its named station clock; world-point projection
 * validates construction roundoff and never supplies a replacement end.
 * their mismatch may only be binary64 coordinate-construction roundoff,
 * admitted here within 64 EPSILON times the coordinate/length scale.
 * The factor is an engineering roundoff policy: the current generating
 * affine combinations take fewer than twenty basic roundings per
 * coordinate, and projection/reconstruction adds roughly twenty more.
 * Sixty-four leaves conservative headroom for the norm and unit bridge;
 * it is not an interval error certificate or an anatomical tolerance.
 * Degenerate/ill-conditioned input may still be refused. A failed
 * premise returns its unavailable-source diagnostic without moving points.
 *
 * @evidence contracts/common.md#principled-implementation The original vertical source owns its station clock; two endpoint knots in X/Z share that exact mm clock and production Y retains its complete original. World projection checks the supplied points without redefining a closed parameter endpoint.
 * @evidence contracts/common.md#clear-and-simple-design Returns the exact SiteViewPart input that create consumes, so original metric queries need no temporary loft or alternate geometry.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Rejects a plan-affine or explicit-height mismatch outside the stated binary64 construction allowance instead of fitting a curve or moving a point.
 * @evidence contracts/common.md#meaningful-documentation States affine ownership, physical station, the roundoff allowance and the unavailable-source failure boundary.
 * @evidence contracts/performance.md#efficient-algorithms Projects and checks n points once; X/Z each have two knots and the existing Y source is shared, with no loft performed.
 * @evidence contracts/performance.md#reuse-equivalent-work The returned declaration is the actual production input and serves independent input-dimension source queries.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns call-owned input arrays or one failure without retaining geometry or a sampler.
 */
export function humanToePartSource(
  input: IAutoMovieHumanToePart.IInput,
): IAutoMovieHumanToePart.ISourceResult {
  const points: AutoMovieVector3Tuple[] = [...input.centres, input.apex];
  const first: AutoMovieVector3Tuple = points[0]!;
  const projected: number[] = points.map(
    (point: AutoMovieVector3Tuple): number =>
      point.reduce(
        (sum: number, value: number, coordinate: number): number =>
          sum + (value - first[coordinate]!) * input.along[coordinate]!,
        0,
      ),
  );
  const stations: number[] =
    input.vertical === undefined
      ? projected
      : input.vertical.height.knots.map(
          (knot: IAutoMovieViewPart.IKnot): number => knot.station,
        );
  if (
    points.length < 4 ||
    stations.length !== points.length ||
    stations[0] !== 0 ||
    input.height <= 0 ||
    !points.every((point: AutoMovieVector3Tuple): boolean =>
      input.vertical === undefined ? point[1] === input.height : point[1] > 0,
    ) ||
    !stations.every(
      (station: number, index: number): boolean =>
        index === 0 || station > stations[index - 1]!,
    )
  ) {
    const diagnostic: IAutoMovieLoftContract.IDiagnostic = {
      producer: `view.${input.name}`,
      level: 2,
      contract: "toe source stations",
      detail: `generating centres and apex need positive heights and their original increasing foot-along clock: [${stations}] mm`,
    };
    return {
      ...humanResultFailure(
        diagnostic.detail,
        "$input.centres",
        stations,
        "positive heights and increasing original stations",
        "construction",
      ),
      value: { source: null, diagnostics: [diagnostic] },
    };
  }
  const total: number = stations.at(-1)!;
  const roundoff: number =
    64 *
    Number.EPSILON *
    Math.max(
      1,
      total,
      ...points.flatMap((point: AutoMovieVector3Tuple): number[] =>
        point.map(Math.abs),
      ),
    );
  for (let index: number = 0; index < points.length; index++) {
    const mismatch: number = Math.hypot(
      ...points[index]!.flatMap(
        (value: number, coordinate: number): number[] =>
          coordinate === 1 && input.vertical !== undefined
            ? [value - input.vertical.at(stations[index]!)[0]]
            : [
                value -
                  first[coordinate]! -
                  ((input.apex[coordinate]! - first[coordinate]!) *
                    stations[index]!) /
                    total,
              ],
      ),
    );
    if (
      Math.abs(mismatch) === Infinity ||
      mismatch > roundoff ||
      Math.abs(projected[index]! - stations[index]!) > roundoff
    ) {
      const diagnostic: IAutoMovieLoftContract.IDiagnostic = {
        producer: `view.${input.name}`,
        level: 2,
        contract: "affine toe origin",
        detail: `centre ${index} misses the declared source origin by ${mismatch} mm or its owned station by ${projected[index]! - stations[index]!} mm beyond binary64 construction allowance ${roundoff} mm`,
      };
      return {
        ...humanResultFailure(
          diagnostic.detail,
          "$input.centres",
          { index, point: points[index], mismatch },
          "centres on the declared foot-along origin and clock",
          "construction",
        ),
        value: { source: null, diagnostics: [diagnostic] },
      };
    }
  }
  function coordinate(axis: 0 | 1 | 2): IAutoMovieViewPart.IOutline {
    return {
      knots: [
        { site: "hidden start", station: 0, value: first[axis] },
        { site: "apex", station: total, value: input.apex[axis] },
      ],
    };
  }
  const origin: IAutoMovieViewParallelAxis.IOrigin = {
    x: coordinate(0),
    y: input.vertical?.height ?? coordinate(1),
    z: coordinate(2),
  };
  const axis: IAutoMovieConstructionParallelAxis = {
    type: "parallel",
    origin: {
      x: humanConstructionViewLength(origin.x),
      y: humanConstructionViewLength(origin.y),
      z: humanConstructionViewLength(origin.z),
    },
    u: { x: 0, y: 1, z: 0 },
    v: { x: input.along[2], y: 0, z: -input.along[0] },
  };
  function site(name: string, station: number): IAutoMovieHumanSectionSite {
    const law: IAutoMovieHumanDigitWalk.ISiteLaw = input.law(name);
    const vertical: [number, number, number, number] | undefined =
      input.vertical?.at(station);
    return {
      site: name,
      station,
      edges: [
        vertical?.[1] ?? law.depth - input.height,
        law.breadth / 2,
        vertical?.[2] ?? -input.height,
        -law.breadth / 2,
      ],
      fullness: { type: "shoulder", shoulder: law.shoulder },
      ...(input.vertical !== undefined || law.jets === undefined
        ? {}
        : { jets: law.jets }),
    };
  }
  const sites: IAutoMovieHumanSectionSite[] = [];
  for (let index: number = 0; index + 1 < input.centres.length; index++) {
    sites.push(
      site(`shaft ${index}`, (stations[index]! + stations[index + 1]!) / 2),
    );
    sites.push(
      site(
        index + 2 === input.centres.length ? "end" : `joint ${index + 1}`,
        stations[index + 1]!,
      ),
    );
  }
  return {
    success: true,
    value: {
      source: {
        name: input.name,
        axis,
        origin,
        sites,
        pole: { end: "both", bottom: 0, top: total },
        ...(input.ranges === undefined ? {} : { ranges: input.ranges }),
        order: input.order,
        samples: input.order,
        gap: input.gap,
      },
      diagnostics: [],
    },
  };
}
