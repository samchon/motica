import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieLoftSectionNative,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { ICorrespondenceConstructionPortCurveUnwrapped } from "./ICorrespondenceConstructionPortCurveUnwrapped";

/**
 * Read the child's rail phase at each loop point by angle, or the refusal.
 *
 * Each phase's rail point stands at the loop point's angle about the rail
 * ring's centroid, in the ring's Newell plane.
 */
export function correspondenceConstructionPortCurvePhases(
  at: IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>,
  loop: readonly AutoMovieVector3Tuple[],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const turn: number = 2 * Math.PI;
  const samples: number = 8 * loop.length;
  const ring: AutoMovieVector3Tuple[] = [];
  for (let j: number = 0; j < samples; ++j) {
    const point: ReturnType<typeof at> = at((turn * j) / samples);
    if (!point.success) return point;
    ring.push([...point.value]);
  }

  // The ring's centroid and its Newell normal (the polygon's area vector).
  let centre: AutoMovieVector3Tuple = [0, 0, 0];
  for (const q of ring) centre = AutoMovieEngineSolidVector.add(centre, AutoMovieEngineSolidVector.scale(q, 1 / samples));
  let area: AutoMovieVector3Tuple = [0, 0, 0];
  ring.forEach((q: AutoMovieVector3Tuple, j: number): void => {
    area = AutoMovieEngineSolidVector.add(
      area,
      AutoMovieEngineSolidVector.cross(AutoMovieEngineSolidVector.sub(q, centre), AutoMovieEngineSolidVector.sub(ring[(j + 1) % samples]!, centre)),
    );
  });
  const normal: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    area,
  );
  if (normal === null)
    return refuseGeometry("construction", "the child's rail ring encloses no area");
  const d0: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    ring[0]!,
    centre,
  );
  const axis: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(
      d0,
      AutoMovieEngineSolidVector.scale(
        normal,
        AutoMovieEngineSolidVector.dot(d0, normal),
      ),
    ),
  );
  if (axis === null)
    return refuseGeometry("construction", "the child's rail ring starts at its centroid");
  // Bound after the refusal, so the hoisted readers below see a present axis.
  const e1: AutoMovieVector3Tuple = axis;
  const e2: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    normal,
    e1,
  );
  function angle(p: AutoMovieVector3Tuple): number {
    const d: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(p, centre);
    return Math.atan2(
      AutoMovieEngineSolidVector.dot(d, e2),
      AutoMovieEngineSolidVector.dot(d, e1),
    );
  }
  function wrap(x: number): number {
    return x - turn * Math.round(x / turn);
  }

  // Both curves must turn once, strictly monotonically, round the centroid.
  function unwrap(
    values: number[],
    what: string,
  ): IAutoMovieResult<ICorrespondenceConstructionPortCurveUnwrapped, IAutoMovieGeometryError, null> {
    const angles: number[] = [values[0]!];
    for (let j: number = 1; j <= values.length; ++j)
      angles.push(
        angles[j - 1]! + wrap(values[j % values.length]! - values[j - 1]!),
      );
    const total: number = angles[values.length]! - angles[0]!;
    const sense: 1 | -1 = total > 0 ? 1 : -1;
    if (Math.abs(Math.abs(total) - turn) >= 1e-6)
      return refuseGeometry("construction", `the ${what} turns ${total.toFixed(6)} rad round the child's rail centroid, not once`);
    for (let j: number = 1; j < angles.length; ++j)
      if (sense * (angles[j]! - angles[j - 1]!) <= 0)
        return refuseGeometry("construction", `the ${what}'s angle round the child's rail centroid is not monotone at ${j - 1}`);
    return { success: true, value: { angles, sense } };
  }
  const rimResult: IAutoMovieResult<ICorrespondenceConstructionPortCurveUnwrapped, IAutoMovieGeometryError, null> = unwrap(
    ring.map(angle),
    "child's rail ring",
  );
  if (!rimResult.success) return rimResult;
  const lapResult: IAutoMovieResult<ICorrespondenceConstructionPortCurveUnwrapped, IAutoMovieGeometryError, null> = unwrap(
    loop.map(angle),
    "loop",
  );
  if (!lapResult.success) return lapResult;
  const rim: ICorrespondenceConstructionPortCurveUnwrapped = rimResult.value;
  const lap: ICorrespondenceConstructionPortCurveUnwrapped = lapResult.value;

  // Invert the ring's unwrapped angle at each loop angle: bracket by the samples, then bisect.
  const found: number[] = [];
  for (const target of lap.angles.slice(0, loop.length)) {
      const base: number = rim.angles[0]!;
      const x: number =
        base +
        rim.sense * ((((rim.sense * (target - base)) % turn) + turn) % turn);
      let j: number = 0;
      while (j < samples - 1 && rim.sense * (rim.angles[j + 1]! - x) < 0) ++j;
      let lo: number = (turn * j) / samples;
      let hi: number = (turn * (j + 1)) / samples;
      for (let step: number = 0; step < 48; ++step) {
        const mid: number = (lo + hi) / 2;
        const point: ReturnType<typeof at> = at(mid);
        if (!point.success) return point;
        const reading: number = rim.angles[j]! + wrap(angle(point.value) - rim.angles[j]!);
        if (rim.sense * (reading - x) < 0) lo = mid;
        else hi = mid;
      }
      found.push((lo + hi) / 2);
  }

  // Unwrap along the clock in the correspondence's direction.
  const direction: number = rim.sense * lap.sense;
  const out: number[] = [found[0]!];
  for (let k: number = 1; k < found.length; ++k) {
    const step: number =
      direction *
      ((((direction * (found[k]! - out[k - 1]!)) % turn) + turn) % turn);
    if (!(step !== 0))
      return refuseGeometry("construction", `the child's rail phase does not advance at column ${k}`);
    out.push(out[k - 1]! + step);
  }
  return { success: true, value: out };
}
