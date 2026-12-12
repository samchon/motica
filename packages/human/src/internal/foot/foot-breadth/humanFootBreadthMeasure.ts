import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionAxis,
  IAutoMovieConstructionKnot,
  IAutoMovieConstructionOutline,
  IAutoMovieHumanFootBreadth,
  IAutoMovieHumanFootPart,
  IAutoMovieHumanSiteControls,
  IAutoMovieHumanToePart,
  IAutoMovieLoftContract,
  IAutoMovieLoftSectionFrame,
  IAutoMovieGeometryError,
  IAutoMovieViewOutline,
  IAutoMovieViewParallelAxis,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanToePartDefine } from "../../digit/toe-part/humanToePartDefine";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanFootPartDefine } from "../foot-part/humanFootPartDefine";
import { humanResultContext } from "../../result/humanResultContext";

/**
 * Read the host and all toes over the same closed foot-along region.
 *
 * @evidence contracts/common.md#principled-implementation Measures original production outlines with the engine's affine-plus-scalar critical candidates and reads each candidate through the actual frame and scalar owner.
 * @evidence contracts/common.md#clear-and-simple-design Returns two source owners or the first failed measuring premise; no section or loft is needed.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Requires authored two-endpoint horizontal affine projections, level measuring directions, fixed transverse planes and a positive span; arbitrary valid Y contributes zero to those projections and is not falsely assigned a zero derivative.
 * @evidence contracts/common.md#meaningful-documentation Defines the regional union, source failure behavior and binary64 critical-candidate limitation.
 * @evidence contracts/performance.md#efficient-algorithms Visits the fixed host-plus-five-toe inventory once, preparing each axis and two source sides once before shared critical queries.
 * @evidence contracts/performance.md#reuse-equivalent-work Uses the supplied final host preparation and each pure toe definition, reusing actual axes and complete side originals for all support candidates.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Returns only two extreme points or a failure string, without persistent state or skin data.
 */
export function humanFootBreadthMeasure(
  foot: IAutoMovieHumanFootPart.IInput,
  toes: readonly IAutoMovieHumanToePart.IInput[],
  definition?: IAutoMovieHumanFootBreadth.IDefinition,
): IAutoMovieResult<IAutoMovieHumanFootBreadth.ISupport, IAutoMovieGeometryError, null> {
  if (
    foot.metatarsal === undefined ||
    foot.metatarsal.span[1] <= foot.metatarsal.span[0]
  )
    return humanResultFailure(
      "Metatarsal group breadth needs an increasing foot-along region",
      "$input.foot.metatarsal",
      foot.metatarsal,
      "an increasing foot-along region",
    );
  const declarations: (IAutoMovieHumanFootBreadth.IDefinition & {
    origin?: IAutoMovieViewParallelAxis.IOrigin;
  })[] = [definition ?? humanFootPartDefine(foot)];
  for (const toe of toes) {
    declarations.push(humanToePartDefine(toe));
  }
  const sign: number = foot.side === "left" ? 1 : -1;
  const across: AutoMovieVector3Tuple = [
    -sign * foot.along[2],
    0,
    sign * foot.along[0],
  ];
  let minimum: IAutoMovieHumanFootBreadth.IReading | undefined;
  let maximum: IAutoMovieHumanFootBreadth.IReading | undefined;
  for (const declaration of declarations) {
    let part: Pick<
      IAutoMovieViewPart,
      "name" | "axis" | "stations" | "side" | "pole"
    > | null;
    let chart: IAutoMovieConstructionAxis | undefined;
    if ("controls" in declaration) {
      const controls: IAutoMovieHumanSiteControls.IControls | null =
        declaration.controls;
      part =
        controls === null
          ? null
          : {
              name: controls.input.name,
              axis: controls.axis,
              stations: controls.scalars.stations,
              side: controls.scalars.side,
              pole: controls.scalars.pole,
            };
      chart = controls?.input.axis;
    } else {
      part = declaration.part;
      chart = declaration.view?.axis;
    }
    if (part === null || chart === undefined)
      return humanResultFailure(
        declaration.diagnostics
          .map((d: IAutoMovieLoftContract.IDiagnostic): string => d.detail)
          .join("; ") || "Group breadth has no prepared source",
        "$input.definition",
        declaration.diagnostics,
        "an admitted foot source declaration",
      );
    const axis: IAutoMovieViewPart["axis"] = part.axis;
    const velocityResult: IAutoMovieResult<IAffineResult, IAutoMovieGeometryError, null> = affine(
      chart,
      foot.along,
      across,
      declaration.origin,
    );
    if (!velocityResult.success)
      return humanResultContext(velocityResult, `${part.name}`);
    const velocity: IAffineResult = velocityResult.value;
    if (part.pole !== "both")
      return humanResultFailure(
        `${part.name}: group breadth requires the closed two-pole source`,
        "$input.definition",
        part.pole,
        "a closed two-pole source",
      );
    const first: number = part.stations[0]!;
    const last: number = part.stations.at(-1)!;
    const start: IAutoMovieLoftSectionFrame = axis.at(first);
    if (start.u[0] !== 0 || start.u[1] !== 1 || start.u[2] !== 0)
      return humanResultFailure(
        `${part.name}: breadth requires the fixed world-up chart`,
        "$input.definition",
        start,
        "a fixed up-axis source frame",
      );
    if (
      start.v[0] !== foot.along[2] ||
      start.v[1] !== 0 ||
      start.v[2] !== -foot.along[0]
    )
      return humanResultFailure(
        `${part.name}: breadth requires the defining foot's fixed across chart`,
        "$input.definition",
        start.v,
        "a source across axis aligned with the defining foot",
      );
    const alongSlope: number = velocity.along;
    if (alongSlope <= 0 || Math.abs(alongSlope) === Infinity)
      return humanResultFailure(
        `${part.name}: affine origin does not advance along the foot`,
        "$input.definition",
        alongSlope,
        "a positive station advance along the foot",
      );
    const firstAlong: number = AutoMovieEngineSolidVector.dot(
      start.origin.map(
        (value: number, c: number): number => value - foot.heel[c]!,
      ) as AutoMovieVector3Tuple,
      foot.along,
    );
    const domain: [number, number] = [
      Math.max(
        first,
        first + (foot.metatarsal.span[0] - firstAlong) / alongSlope,
      ),
      Math.min(
        last,
        first + (foot.metatarsal.span[1] - firstAlong) / alongSlope,
      ),
    ];
    if (domain[0] > domain[1]) continue;
    for (const quarter of [1, 3] as const) {
      const outlineResult: IAutoMovieViewOutline.IResult =
        AutoMovieEngineViewOutline.create(
          quarter === 1 ? part.side.positive : part.side.negative,
          { bottom: first, top: last },
        );
      if (!outlineResult.success) return humanResultContext(outlineResult, part.name);
      const outline: IAutoMovieViewOutline.IOutline = outlineResult.value;
      const candidates: ReturnType<typeof AutoMovieEngineViewOutline.supportStations> = domain[0] === domain[1]
        ? { success: true as const, value: [domain[0]] }
        : AutoMovieEngineViewOutline.supportStations(
            outline,
            velocity.across,
            AutoMovieEngineSolidVector.dot(start.v, across),
            domain,
          );
      if (!candidates.success)
        return humanResultContext(candidates, `${part.name}`);
      for (const station of candidates.value) {
        const edgeResult = AutoMovieEngineViewOutlineRead.value(
          outline,
          station,
        );
        if (!edgeResult.success) return humanResultContext(edgeResult, `${part.name}`);
        const edge = edgeResult.value;
        const frame: IAutoMovieLoftSectionFrame = axis.at(station);
        const point: AutoMovieVector3Tuple = frame.origin.map(
          (value: number, c: number): number => value + frame.v[c]! * edge,
        ) as AutoMovieVector3Tuple;
        const offset: AutoMovieVector3Tuple = point.map(
          (value: number, c: number): number => value - foot.heel[c]!,
        ) as AutoMovieVector3Tuple;
        const reading: IAutoMovieHumanFootBreadth.IReading = {
          part: part.name,
          quarter,
          station,
          point,
          along: AutoMovieEngineSolidVector.dot(offset, foot.along),
          across: AutoMovieEngineSolidVector.dot(offset, across),
        };
        if (![...point, reading.along, reading.across].every((value: number): boolean => Math.abs(value) !== Infinity))
          return humanResultFailure(
            `${part.name}: overflowed source support`,
            "$input.definition",
            reading,
            "representable foot support coordinates",
          );
        if (minimum === undefined || reading.across < minimum.across)
          minimum = reading;
        if (maximum === undefined || reading.across > maximum.across)
          maximum = reading;
      }
    }
  }
  if (
    minimum === undefined ||
    maximum === undefined ||
    maximum.across <= minimum.across
  )
    return humanResultFailure(
      "Metatarsal group has no positive source breadth",
      "$input.foot.metatarsal",
      foot.metatarsal,
      "two admitted support points spanning positive breadth",
    );
  return {
    success: true,
    value: { minimum, maximum, breadth: maximum.across - minimum.across },
  };
}

/**
 * Read only the two horizontal affine projections; the independent height source contributes exactly zero to both directions.
 */
function affine(
  axis: IAutoMovieConstructionAxis,
  along: AutoMovieVector3Tuple,
  across: AutoMovieVector3Tuple,
  origin?: IAutoMovieViewParallelAxis.IOrigin,
): IAutoMovieResult<IAffineResult, IAutoMovieGeometryError, null> {
  if (along[1] !== 0 || across[1] !== 0)
    return humanResultFailure(
      "Planar support requires horizontal measuring directions",
      "$input.along",
      { along, across },
      "two horizontal measuring directions",
    );
  if (axis.type === "straight") {
    const velocity: AutoMovieVector3Tuple = [
      axis.v.y * axis.u.z - axis.v.z * axis.u.y,
      axis.v.z * axis.u.x - axis.v.x * axis.u.z,
      axis.v.x * axis.u.y - axis.v.y * axis.u.x,
    ];
    return {
      success: true,
      value: {
        along: AutoMovieEngineSolidVector.dot(velocity, along),
        across: AutoMovieEngineSolidVector.dot(velocity, across),
      },
    };
  }
  if (axis.type !== "parallel")
    return humanResultFailure(
      "Across support requires a straight or explicitly affine parallel source",
      "$input.axis",
      axis.type,
      "a straight or affine parallel source",
    );
  const x: IAutoMovieConstructionOutline = origin?.x ?? axis.origin.x;
  const stations: number[] = x.knots.map(
    (k: IAutoMovieConstructionKnot): number => k.station,
  );
  const values: number[] = [];
  for (const key of ["x", "z"] as const) {
    const source: IAutoMovieConstructionOutline =
      origin?.[key] ?? axis.origin[key];
    if (
      source.parameter !== undefined ||
      source.range !== undefined ||
      source.knots.length !== 2 ||
      source.knots.some(
        (k: IAutoMovieConstructionKnot, i: number): boolean =>
          k.jet !== undefined || k.station !== stations[i],
      )
    )
      return humanResultFailure(
        "Parallel horizontal origin must declare two common physical-station endpoint knots without parameter, jets or range",
        "$input.origin",
        source,
        "two common physical-station endpoint knots without parameter, jets or range",
      );

    // The actual mm owner takes precedence over serialization: a unit

    // round trip is not an exact replacement for its closed source clock.
    const converted:
      | IAutoMovieViewPart.IOutline
      | IAutoMovieConstructionOutline =
      origin === undefined
        ? AutoMovieEngineViewOutline.scale(source, 1000, 1000)
        : source;
    values.push(
      (converted.knots[1]!.value - converted.knots[0]!.value) /
        (converted.knots[1]!.station - converted.knots[0]!.station),
    );
  }
  return values.some((value: number): boolean => Math.abs(value) === Infinity)
    ? humanResultFailure(
      "Affine source projections overflow",
      "$input.origin",
      values,
      "representable affine projections",
    )
    : {
        success: true,
        value: {
          along: values[0]! * along[0] + values[1]! * along[2],
          across: values[0]! * across[0] + values[1]! * across[2],
        },
      };
}

interface IAffineResult {
  along: number;
  across: number;
}
