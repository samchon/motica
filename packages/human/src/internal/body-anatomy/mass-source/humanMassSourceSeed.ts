import {
  AutoMovieEngineIllinois,
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  AutoMovieVector3Tuple,
  IAutoMovieHumanGlutealParent,
  IAutoMovieHumanMassSource,
  IAutoMovieResult,
  IAutoMovieRootSearch,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";

/**
 * Locate the lower guide's actual exit from the same composite parent.
 *
 * @evidence contracts/common.md#principled-implementation Reads the actual signed guide and axis, then the consumed whole-parent chord at each point; the exiting boundary supplies the host face.
 * @evidence contracts/common.md#clear-and-simple-design Returns one source-owned seed datum or a named unsupported premise, before final solid construction.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not assume the central wall or root-contact owner is the crossing owner, substitute a support maximum, or fabricate a kept face.
 * @evidence contracts/common.md#meaningful-documentation Bounded discovery checks one declared lower guide and cannot certify all phases, global loop count or the final trimmed atlas.
 * @evidence contracts/performance.md#efficient-algorithms Named/critical partitions have eight discovery subdivisions each and one bounded existing Illinois solve; no raw loft is built.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses the mass original and its retained parent reader; final construction consumes the resulting owner.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The result holds one point/name/station and the synchronous discovery retains no cache or surface.
 */
export function humanMassSourceSeed(
  part: IAutoMovieViewPart,
  connection: IAutoMovieHumanMassSource.IConnection,
): IAutoMovieResult<IAutoMovieHumanMassSource.ISeed, IAutoMovieGeometryError, null> {
  const first: number = part.stations[0]!;
  const last: number = part.stations.at(-1)!;
  const outlineResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(part.front.negative, { top: last });
  if (!outlineResult.success) return outlineResult;
  const warnings: IAutoMovieGeometryError[] = [...(outlineResult.warnings ?? [])];
  function fail(
    reason: string,
    path: string,
    value: unknown,
    expected: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return { ...humanResultFailure(reason, path, value, expected, "construction"), warnings };
  }
  const outline: IAutoMovieViewOutline.IOutline = outlineResult.value;
  function at(station: number): IAutoMovieResult<IGuideReading, IAutoMovieGeometryError, null> {
    const edgeResult: ReturnType<typeof AutoMovieEngineViewOutlineRead.value> =
      AutoMovieEngineViewOutlineRead.value(outline, station);
    if (edgeResult.warnings !== undefined) warnings.push(...edgeResult.warnings);
    if (!edgeResult.success) return { ...edgeResult, warnings };
    const edge: number = edgeResult.value;
    const frame: ReturnType<typeof part.axis.at> = part.axis.at(station);
    const point: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
      frame.origin,
      AutoMovieEngineSolidVector.scale(frame.u, edge),
    );
    const chords: IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> =
      connection.parent.chord(point[1], point[2]);
    if (chords.warnings !== undefined) warnings.push(...chords.warnings);
    if (!chords.success) return { ...chords, warnings };
    if (chords.value.length !== 1)
      return fail(
        "The lower source guide has no unique admitted parent chord",
        "$input.connection",
        { station, point },
        "one admitted parent chord at the guide station",
      );
    const boundary: IAutoMovieHumanGlutealParent.IBoundary =
      connection.normal[0] > 0 ? chords.value[0]!.front : chords.value[0]!.back;
    return {
      success: true,
      value: {
        residual: connection.normal[0] * (point[0] - boundary.x),
        point,
        boundary,
      },
    };
  }
  const anchors: number[] = [
    ...new Set([
      first,
      last,
      ...outline.knots.map(
        (k: IAutoMovieViewPart.IKnot): number => k.station,
      ),
      ...AutoMovieEngineViewOutline.criticalStations(outline),
    ]),
  ].sort((a: number, b: number): number => a - b);
  const stations: number[] = anchors.flatMap(
    (station: number, index: number): number[] =>
      index + 1 === anchors.length
        ? [station]
        : Array.from(
            { length: 8 },
            (_: unknown, k: number): number =>
              station + ((anchors[index + 1]! - station) * k) / 8,
          ),
  );
  let prior: ISeedPrior | undefined;
  let bracket: [number, number] | undefined;
  for (const station of stations) {
    const reading: IAutoMovieResult<IGuideReading, IAutoMovieGeometryError, null> = at(station);
    if (!reading.success) return reading;
    const value: IGuideReading = reading.value;
    if (Math.abs(value.residual) === Infinity)
      return fail(
        "The lower source guide has an overflowed parent residual",
        "$input.part",
        { station, residual: value.residual },
        "a representable parent residual",
      );
    if (prior === undefined && value.residual >= 0)
      return fail(
        "The lower source guide does not start inside its actual parent",
        "$input.part",
        { station, residual: value.residual },
        "a guide starting inside its parent",
      );
    if (prior !== undefined && prior.value <= 0 && value.residual > 0) {
      if (bracket !== undefined)
        return fail(
          "The lower source guide has multiple sampled exits from its parent",
          "$input.part",
          { bracket, station },
          "a guide with one exit from its parent",
        );
      bracket = [prior.station, station];
    }
    if (prior !== undefined && prior.value > 0 && value.residual < 0)
      return fail(
        "The lower source guide re-enters its parent",
        "$input.part",
        { station, residual: value.residual },
        "a guide that stays outside after exiting",
      );
    prior = { station, value: value.residual };
  }
  if (bracket === undefined)
    return fail(
      "The lower source guide has no sampled parent exit bracket",
      "$input.part",
      [first, last],
      "a guide with a sampled exit bracket",
    );
  // A refused reading has no residual: it stops the search and is returned.
  let failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | undefined;
  const found: IAutoMovieRootSearch = AutoMovieEngineIllinois.search(
    (station: number): number | null => {
      const value: IAutoMovieResult<IGuideReading, IAutoMovieGeometryError, null> = at(station);
      if (!value.success) {
        failure = value;
        return null;
      }
      return value.value.residual;
    },
    bracket[0],
    bracket[1],
    1e-9,
    100,
  );
  if (failure !== undefined) return failure;
  if (!found.success)
    return fail(
      "The lower source parent exit did not converge",
      "$input.part",
      bracket,
      "a guide whose parent exit resolves within the bracket",
    );
  const station: number = found.value;
  const exit: IAutoMovieResult<IGuideReading, IAutoMovieGeometryError, null> = at(station);
  if (!exit.success) return exit;
  const value: IGuideReading = exit.value;
  return Math.abs(value.residual) > 1e-9
    ? fail(
      "The lower source parent exit has an unsupported residual",
      "$input.part",
      { station, residual: value.residual },
      "a guide exit within the declared residual",
    )
    : {
        success: true,
        warnings,
        value: {
          owner: value.boundary.owner,
          point: value.point,
          part: { station, phase: Math.PI },
          host: {
            station: value.boundary.station,
            phase: value.boundary.phase,
          },
        },
      };
}

interface ISeedPrior {
  station: number;
  value: number;
}

/**
 * One lower-guide point against its exiting parent boundary.
 */
interface IGuideReading {
  residual: number;
  point: AutoMovieVector3Tuple;
  boundary: IAutoMovieHumanGlutealParent.IBoundary;
}
