import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieViewJointedPath,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineAxisDirection } from "../../../geometry/AutoMovieEngineAxisDirection";
import { AutoMovieEngineSolidVector } from "../../../geometry/AutoMovieEngineSolidVector";
import { integrate } from "./integrate";

/**
 * Prepare segment lengths, unit directions and turns in millimetres.
 *
 * A broken separation, turn or cumulative arclength returns its diagnostic.
 */
export function prepare(
  centres: readonly AutoMovieVector3Tuple[],
  halves: readonly number[],
): IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> {
  const m: number = centres.length;
  if (m < 2)
    return refuseGeometry("surface", `${m} centres, at least two needed`);
  if (halves.length !== m - 2)
    return refuseGeometry("surface", `${halves.length} half lengths for ${m - 2} interior centres`);
  const directions: AutoMovieVector3Tuple[] = [];
  const lengths: number[] = [];
  for (let i: number = 0; i + 1 < m; i++) {
    const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      centres[i + 1]!,
      centres[i]!,
    );
    const l: number = Math.hypot(d[0], d[1], d[2]);
    // The upper bound detects overflow of this code's own separation
    // arithmetic, not an invalid input.
    if (l === 0 || l === Infinity)
      return refuseGeometry("surface", `centres ${i} and ${i + 1} have no positive separation without overflow`);
    directions.push(AutoMovieEngineAxisDirection.unit(d, l));
    lengths.push(l);
  }

  // Full-turn displacement determines the symmetric setback on both segments.
  const turns: IAutoMovieViewJointedPath.ITurn[] = [];
  for (let i: number = 1; i + 1 < m; i++) {
    const h: number = halves[i - 1]!;
    const a: AutoMovieVector3Tuple = directions[i - 1]!;
    const b: AutoMovieVector3Tuple = directions[i]!;
    const n: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(a, b);
    const ln: number = Math.hypot(n[0], n[1], n[2]);
    const angle: number = Math.atan2(ln, AutoMovieEngineSolidVector.dot(a, b));
    if (angle >= Math.PI - 1e-9)
      return refuseGeometry("surface", `segments ${i - 1} and ${i} are opposite`);
    if (h < 0 || (angle > 0 && h === 0))
      return refuseGeometry("surface", `half length ${h} at centre ${i} must be nonnegative, and positive for a nonzero turn`);
    const axis: AutoMovieVector3Tuple =
      ln > 0 ? AutoMovieEngineAxisDirection.unit(n, ln) : [0, 0, 0];
    const turn: IAutoMovieViewJointedPath.ITurn = {
      centre: i,
      half: angle === 0 ? 0 : h,
      angle,
      axis,
      setback: angle === 0 ? 0 : h,
      start: 0,
    };
    if (turn.angle > 0) {
      const displacement: AutoMovieVector3Tuple = integrate(a, turn, 2 * h);
      const bisector: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.add(
        a,
        b,
      );
      turn.setback = AutoMovieEngineSolidVector.dot(displacement, bisector) / AutoMovieEngineSolidVector.dot(bisector, bisector);
    }
    turns.push(turn);
  }
  for (let i: number = 0; i + 1 < m; i++) {
    const before: number = i >= 1 ? turns[i - 1]!.setback : 0;
    const after: number = i + 1 < m - 1 ? turns[i]!.setback : 0;
    if (before + after >= lengths[i]!)
      return refuseGeometry("surface", `the turns' set-backs ${before} and ${after} overrun segment ${i} of length ${lengths[i]}`);
  }

  // The same setback/turn lengths date each turn in physical arclength.
  let s: number = 0;
  for (let i: number = 0; i < turns.length; i++) {
    const t: IAutoMovieViewJointedPath.ITurn = turns[i]!;
    const previous: number = i >= 1 ? turns[i - 1]!.setback : 0;
    s += lengths[i]! - previous - t.setback;
    t.start = s;
    s += 2 * t.half;
    // Detects overflow of this code's own arclength sum, not an invalid
    // input.
    if (s === Infinity)
      return refuseGeometry("surface", `path arclength through centre ${t.centre} exceeds the station range`);
  }
  const tail: number =
    lengths[lengths.length - 1]! - (turns[turns.length - 1]?.setback ?? 0);
  // Detects overflow of this code's own arclength sum, not an invalid input.
  if (s + tail === Infinity)
    return refuseGeometry("surface", `path arclength at the last centre ${m - 1} exceeds the station range`);
  return { success: true, value: { directions, lengths, turns } };
}
