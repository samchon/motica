import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanHarmonicField } from "../skin-rig/IHumanHarmonicField";
import type { IHumanLidPoint } from "./IHumanLidPoint";
import type { IHumanLidRig } from "./IHumanLidRig";
import type { IHumanLidSample } from "./IHumanLidSample";
import type { IHumanLidShift } from "./IHumanLidShift";

/**
 * Extend one motion from the anterior lid to the surrounding face.
 *
 * Use the Dirichlet displacement solve of PMP 1c0820b1 in globe coordinates.
 * Cartesian displacements cut through the globe when a closed lid looks down.
 * Transport the change in latitude, elevation and clearance instead. Each
 * boundary sample uses its actual displacement at this key, so the carried
 * face and the aperture do not separately drive the same skin.
 *
 * @param side Eye at rest.
 * @param positions Whole skin in metres.
 * @param points Shelf and lining in eye coordinates.
 * @param face Free vertices with rest latitude, elevation and gap.
 * @param coincident Canonical vertex of each weld.
 * @param field Cotangent system for the free facial patch.
 * @returns Placement of the adjacent face at one key.
 */
export function prepareHumanLidExterior(
  side: IHumanLidRig.ISide,
  positions: ArrayLike<number>,
  points: ReadonlyMap<number, IHumanLidPoint>,
  face: ReadonlyMap<number, AutoMovieVector3Tuple>,
  coincident: Int32Array,
  field: IHumanHarmonicField,
): (
  samples: ReadonlyMap<number, IHumanLidSample>,
  radius: IHumanLidRig.ISide["radius"],
  carried: ReadonlyMap<number, IHumanLidShift>,
) => void {
  const boundary: Map<number, AutoMovieVector3Tuple> = new Map();
  const rest: Map<number, AutoMovieVector3Tuple> = new Map();
  field.boundary((_: number, v: number): void => {
    if (boundary.has(v)) return;
    const anchor: IHumanLidPoint | undefined = points.get(v);
    if (anchor !== undefined) {
      boundary.set(v, [anchor.latitude, anchor.elevation, anchor.gap]);
      return;
    }
    const p: AutoMovieVector3Tuple = [
      positions[3 * v]! - side.centre[0],
      positions[3 * v + 1]! - side.centre[1],
      positions[3 * v + 2]! - side.centre[2],
    ];
    rest.set(v, p);
    boundary.set(v, [
      Math.atan2(p[2], Math.hypot(p[0], p[1])),
      Math.atan2(p[1], p[0]),
      Math.hypot(...p) - side.radius(...p),
    ]);
  });
  return (
    samples: ReadonlyMap<number, IHumanLidSample>,
    radius: IHumanLidRig.ISide["radius"],
    carried: ReadonlyMap<number, IHumanLidShift>,
  ): void => {
    const delta: Map<number, AutoMovieVector3Tuple> = new Map();
    for (const [v, [latitude, elevation, gap]] of boundary) {
      const start: AutoMovieVector3Tuple = samples.get(v)?.point ?? rest.get(v)!;
      const shift: AutoMovieVector3Tuple | undefined = carried.get(v)?.position;
      const x: number = start[0] + (shift?.[0] ?? 0);
      const y: number = start[1] + (shift?.[1] ?? 0);
      const z: number = start[2] + (shift?.[2] ?? 0);
      // ROS angles a96224f9, shortest_angular_distance. Two atan2 readings
      // differ by at most one revolution, even across the rear axis.
      let turn: number = Math.atan2(y, x) - elevation;
      if (turn > Math.PI) turn -= 2 * Math.PI;
      else if (turn <= -Math.PI) turn += 2 * Math.PI;
      delta.set(v, [
        Math.atan2(z, Math.hypot(x, y)) - latitude,
        turn,
        Math.hypot(x, y, z) - radius(x, y, z) - gap,
      ]);
    }
    const latitudeSum: Float64Array = new Float64Array(field.nodes.length);
    const elevationSum: Float64Array = new Float64Array(field.nodes.length);
    const gapSum: Float64Array = new Float64Array(field.nodes.length);
    field.boundary((i: number, v: number, w: number): void => {
      const change: AutoMovieVector3Tuple = delta.get(v)!;
      latitudeSum[i]! += w * change[0];
      elevationSum[i]! += w * change[1];
      gapSum[i]! += w * change[2];
    });
    const spread: Float64Array = field.solve(latitudeSum);
    const pitch: Float64Array = field.solve(elevationSum);
    const lift: Float64Array = field.solve(gapSum);
    for (const [v, [latitude, elevation, gap]] of face) {
      const i: number = field.unknown[coincident[v]!]!;
      const a: number = latitude + spread[i]!;
      const b: number = elevation + pitch[i]!;
      const cos: number = Math.cos(a);
      const p: AutoMovieVector3Tuple = samples.get(v)!.point;
      p[0] = cos * Math.cos(b);
      p[1] = cos * Math.sin(b);
      p[2] = Math.sin(a);
      const distance: number = radius(...p) + gap + lift[i]!;
      for (let axis: number = 0; axis < 3; ++axis) p[axis]! *= distance;
    }
  };
}
