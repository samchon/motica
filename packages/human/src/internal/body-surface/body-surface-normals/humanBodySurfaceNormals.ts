import { AutoMovieEngineLoftJet } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_NORMALS_AGREE } from "./HUMAN_BODY_SURFACE_NORMALS_AGREE";
import { humanBodySurfaceNormalsPlace } from "./humanBodySurfaceNormalsPlace";
import { humanBodySurfaceNormalsStationJet } from "./humanBodySurfaceNormalsStationJet";

/**
 * Shading normals from the lofted surface itself.
 *
 * The mesh joins equal phases of consecutive stations, and where a chain's
 * correspondence slides along its sections (5 to 7 mm per 0.8 mm of station
 * beside the outer eye corners) or a child's own ring meets the ring it
 * inherits by a zipper, the triangles cut across the curved surface. Their
 * area-weighted normals then turn by several degrees from one band to the
 * next, which shaded as lines along the head rings and round the hips
 * although the surface those rings lie on is smooth (profiled in fixed
 * planes, its slope is continuous to 0.1 mm). Every regular vertex with loft
 * coordinates takes the analytic normal when the original physical jets are
 * available. Otherwise its actual phase derivative and the existing
 * {@link STEP} mm station difference give `dS/dt x dS/ds`, oriented with the
 * mesh normal. Retained cap geometry needs Point0 only, so vertices outside
 * the principal physical2 domain keep their triangle normals without
 * inventing missing derivatives. A vertex without coordinates, or whose two
 * normals differ by more than {@link AGREE} degrees (a pinch bridge or a pole
 * apex, where the mesh is the surface), keeps the mesh normal.
 */
export function humanBodySurfaceNormals(
  calibration: IAutoMovieHumanBodyCalibration,
  coordinates: readonly number[],
  mesh: number[],
): IAutoMovieResult<number[], IAutoMovieGeometryError> {
  const out: number[] = [...mesh];
  const errors: IAutoMovieGeometryError[] = [];
  const cosine: number = Math.cos(
    (HUMAN_BODY_SURFACE_NORMALS_AGREE * Math.PI) / 180,
  );
  const cache: Map<
    number,
    Map<number, ReturnType<typeof humanBodySurfaceNormalsStationJet>>
  > = new Map();
  for (let v: number = 0; 3 * v + 2 < coordinates.length; v++) {
    const index: number = coordinates[3 * v]!;
    const s: number = coordinates[3 * v + 1]!;
    const t: number = coordinates[3 * v + 2]!;
    if (index === Infinity || t === Infinity) continue;
    const target: IAutoMovieLoftChain = calibration.chains[index]!;

    // Owned cap Point0 is sufficient for geometry, not physical2. Keep
    // existing triangle normals outside the principal regular jet domain.
    if (
      (target.pole?.source !== undefined ||
        target.opposite?.source !== undefined) &&
      (s < target.layers[0]!.y || s > target.layers.at(-1)!.y)
    )
      continue;

    // A chain with jets has its exact normal, oriented with the mesh's.
    if (AutoMovieEngineLoftJet.carries(target)) {
      const jet = AutoMovieEngineLoftJet.at(target, s, t);
      if (!jet.success) {
        errors.push(...jet.errors);
        continue;
      }
      const n = AutoMovieEngineLoftJet.normal(jet.value);
      if (n === null) continue;
      const c: number =
        n[0] * mesh[3 * v]! +
        n[1] * mesh[3 * v + 1]! +
        n[2] * mesh[3 * v + 2]!;
      if (Math.abs(c) < cosine) continue;
      for (let k: number = 0; k < 3; k++)
        out[3 * v + k] = (c < 0 ? -1 : 1) * n[k]!;
      continue;
    }
    // By chain and station (numbers, so a station's two zeros share an
    // entry as their text did).
    let stations = cache.get(index);
    if (stations === undefined) cache.set(index, (stations = new Map()));
    let jet = stations.get(s);
    if (jet === undefined) {
      jet = humanBodySurfaceNormalsStationJet(target, s);
      stations.set(s, jet);
      if (!jet.success) errors.push(...jet.errors);
    }
    if (!jet.success) continue;
    const a = humanBodySurfaceNormalsPlace(target, jet.value.lo, t);
    const b = humanBodySurfaceNormalsPlace(target, jet.value.hi, t);
    const tangent = jet.value.here(t);
    if (!a.success || !b.success || !tangent.success) {
      if (!a.success) errors.push(...a.errors);
      if (!b.success) errors.push(...b.errors);
      if (!tangent.success) errors.push(...tangent.errors);
      continue;
    }
    const dt = tangent.value.t;
    const p = a.value;
    const q = b.value;
    const ds: number[] = [0, 1, 2].map((k: number): number => q[k]! - p[k]!);
    const n: number[] = [
      dt[1]! * ds[2]! - dt[2]! * ds[1]!,
      dt[2]! * ds[0]! - dt[0]! * ds[2]!,
      dt[0]! * ds[1]! - dt[1]! * ds[0]!,
    ];
    const length: number = Math.hypot(n[0]!, n[1]!, n[2]!);
    if (length <= 1e-12) continue;
    const m: number[] = mesh.slice(3 * v, 3 * v + 3);
    let c: number = (n[0]! * m[0]! + n[1]! * m[1]! + n[2]! * m[2]!) / length;
    const sign: number = c < 0 ? -1 : 1;
    c *= sign;
    if (c < cosine) continue;
    for (let k: number = 0; k < 3; k++)
      out[3 * v + k] = (sign * n[k]!) / length;
  }
  return errors.length === 0
    ? { success: true, value: out }
    : { success: false, value: out, errors };
}
