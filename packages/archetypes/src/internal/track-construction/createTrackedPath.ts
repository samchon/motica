import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSweep,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieGeometryError,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSweepFrame,
  IAutoMovieSweepPath,
  IAutoMovieTrackPath,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { UP } from "../world-axes/UP";

/**
 * Prepare a reusable banked path through XYZ waypoints.
 *
 * @param input Local waypoints, closure and optional bank and lateral input.
 * @returns Approximate arc stations and their shared rigid frame sampler, or
 *   the waypoint, bank or orientation finding that prevented preparation.
 */
export function createTrackedPath(
  input: IAutoMovieTrackPath.IInput,
): IAutoMovieResult<IAutoMovieTrackPath.IPrepared, IAutoMovieArchetypeError | IAutoMovieGeometryError, null> {
  const closed: boolean = input.closed ?? false;
  const points: IAutoMovieVector3[] = input.points.map(
    (point: IAutoMovieVector3): IAutoMovieVector3 => ({ ...point }),
  );
  const minimum: number = closed ? 3 : 2;
  if (points.length < minimum)
    return refuseArchetypeOperation({
      kind: "parameter", archetype: "trackedPath", axis: "points", value: points.length,
      feasible: { kind: "range", minimum, maximum: null, unit: "waypoints" },
      reason: "Track needs at least two open or three closed waypoints",
      fix: `Supply at least ${minimum} distinct waypoints.`,
    });
  const banks: number[] =
    input.banks === undefined
      ? points.map((): number => 0)
      : Array.from(input.banks);
  if (banks.length !== points.length)
    return refuse("banks", banks.length, "Track banks must contain one angle per waypoint", `Supply ${points.length} bank angles in degrees.`);
  if (closed) {
    points.push({ ...points[0]! });
    banks.push(banks[0]!);
  }

  const chords: number[] = [0];
  for (let i: number = 1; i < points.length; ++i) {
    const distance: number = AutoMovieEngineVector3.distance(
      points[i - 1]!,
      points[i]!,
    );
    const total: number = chords[i - 1]! + distance;
    const index: number = closed && i === points.length - 1 ? 0 : i;
    if (total <= chords[i - 1]!)
      return refuse(`points[${index}]`, distance, `Track chord at waypoint ${index} does not increase`, "Move consecutive waypoints apart enough to produce distinct cumulative distances.");
    const bankChange: number = Math.abs(banks[i]! - banks[i - 1]!);
    if (bankChange > 180)
      return refuseArchetypeOperation({
        kind: "parameter", archetype: "trackedPath", axis: `banks[${index}]`, value: bankChange,
        feasible: { kind: "range", minimum: 0, maximum: 180, unit: "degrees" },
        reason: `Track bank change at waypoint ${index} exceeds a half turn`,
        fix: "Use a bank change of at most 180 degrees between consecutive waypoints.",
      });
    chords.push(total);
  }

  const firstDirection: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(points[1]!, points[0]!),
  );
  const direction: IAutoMovieVector3 = closed
    ? AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.add(
          firstDirection,
          AutoMovieEngineVector3.normalize(
            AutoMovieEngineVector3.subtract(
              points[0]!,
              points[points.length - 2]!,
            ),
          ),
        ),
      )
    : firstDirection;
  if (AutoMovieEngineVector3.length(direction) < 1e-9)
    return refuse("points[0]", points[0], "Closed track reverses at the seam", "Arrange the first and last spans to travel through the closure without reversing.");
  let lateral: IAutoMovieVector3 | undefined = input.lateral;
  if (lateral === undefined) {
    const transverse: IAutoMovieVector3 = AutoMovieEngineVector3.cross(UP, direction);
    lateral = AutoMovieEngineVector3.length(transverse) > 1e-9 ? transverse : { x: 1, y: 0, z: 0 };
  }
  const prepared = AutoMovieEngineSweep.frameSweepSpine({
    points,
    normal: lateral,
    ...(closed ? { tangents: { start: direction, end: direction } } : {}),
  });
  if (!prepared.success) return prepared;
  const path: IAutoMovieSweepPath = prepared.value;
  const first: IAutoMovieSweepFrame = path.frame(0);

  // Transport around a loop need not return the first lateral axis. Distribute the measured correction along the loop.
  let correction: number = 0;
  if (closed) {
    const last: IAutoMovieSweepFrame = path.frame(1);
    correction = Math.atan2(
        AutoMovieEngineVector3.dot(
          first.normal,
          AutoMovieEngineVector3.cross(last.x, first.x),
        ),
        AutoMovieEngineVector3.dot(last.x, first.x),
      ) / AutoMovieArchetypeUnits.DEGREE;
  }
  const chordLength: number = chords[chords.length - 1]!;
  const parameters: number[] = [0];
  const stations: number[] = [0];
  const sectionBanks: number[] = [banks[0]!];
  let previous: IAutoMovieVector3 = first.origin;
  for (let i: number = 1; i < points.length; ++i) {
    for (let j: number = 1; j <= SECTIONS_PER_SPAN; ++j) {
      const fraction: number = j / SECTIONS_PER_SPAN;
      const u: number =
        ((1 - fraction) * chords[i - 1]! + fraction * chords[i]!) / chordLength;
      const point: IAutoMovieVector3 = path.point(u);
      const total: number =
        stations[stations.length - 1]! +
        AutoMovieEngineVector3.distance(previous, point);
      if (total <= stations[stations.length - 1]!)
        return refuse(`points[${closed && i === points.length - 1 ? 0 : i}]`, total, `Track spline interval at waypoint ${i} does not increase`, "Adjust the adjacent waypoints so each prepared spline section advances.");
      parameters.push(u);
      stations.push(total);
      sectionBanks.push((1 - fraction) * banks[i - 1]! + fraction * banks[i]!);
      previous = point;
    }
  }
  const length: number = stations[stations.length - 1]!;

  const value: IAutoMovieTrackPath.IPrepared = Object.freeze({
    stations: Object.freeze(stations),
    length,
    closed,
    frame: (distance: number): IAutoMovieTransform => {
      if (distance < 0 || distance > length)
        throw new Error("Track frame distance must be within the path");
      if (closed && distance === length) distance = 0;

      let left: number = 0;
      let right: number = stations.length - 1;
      while (right - left > 1) {
        const middle: number = Math.floor((left + right) / 2);
        if (stations[middle]! <= distance) left = middle;
        else right = middle;
      }
      const fraction: number =
        (distance - stations[left]!) / (stations[right]! - stations[left]!);
      const u: number =
        (1 - fraction) * parameters[left]! + fraction * parameters[right]!;
      const frame: IAutoMovieSweepFrame = path.frame(u);
      const bank: number =
        (1 - fraction) * sectionBanks[left]! +
        fraction * sectionBanks[right]! +
        correction * (distance / length);
      const rotation: IAutoMovieQuaternion =
        AutoMovieEngineMath.quaternionFromBasis(frame.x, frame.y, frame.normal);
      return {
        translation: frame.origin,
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(
            rotation,
            turnBank(bank),
          ),
        ),
        scale: { ...AutoMovieArchetypeFrame.UNIT },
      };
    },
  });
  return { ...prepared, value };

  function refuse(axis: string, value: unknown, reason: string, fix: string): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
    return refuseArchetypeOperation({ kind: "parameter", archetype: "trackedPath", axis, value, reason, fix });
  }
}

/**
 * Start with 32 chord and display sections per spline span.
 */
const SECTIONS_PER_SPAN: number = 32;

/**
 * The axis of the bank in the local track frame.
 */
const FORWARD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
const turnBank = AutoMovieEngineQuaternion.prepareAxisAngle(FORWARD);
