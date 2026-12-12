import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionRealization,
} from "@automovie/interface";

import { humanEyelidPortBand } from "../head/eyelid-port/humanEyelidPortBand";
import type { IHumanHarmonicField } from "../skin-rig/IHumanHarmonicField";
import { prepareHumanHarmonicField } from "../skin-rig/prepareHumanHarmonicField";
import type { IHumanLidPoint } from "./IHumanLidPoint";
import type { IHumanLidRig } from "./IHumanLidRig";
import type { IHumanLidSample } from "./IHumanLidSample";
import type { IHumanLidShift } from "./IHumanLidShift";
import { prepareHumanLidChords } from "./prepareHumanLidChords";
import { prepareHumanLidExterior } from "./prepareHumanLidExterior";
import { prepareHumanLidSeam } from "./prepareHumanLidSeam";
import { prepareHumanLidShelf } from "./prepareHumanLidShelf";
import { prepareHumanLidTurn } from "./prepareHumanLidTurn";

/**
 * Bind each side of the eyelid shelf to its adjoining surface.
 *
 * The angular displacement of the posterior edge extends harmonically
 * through the lining. This keeps a moving rim from leaving the next ring
 * behind. On the skin side a single displacement extends
 * from the anterior edge to the carried face at the orbital boundary.
 * Both fields use the clamped cotangents of prepareHumanHarmonicField.
 *
 * @param side Eye to bind.
 * @param mesh Rest skin and material charts.
 * @param boundary Vertices on strip triangles, including their skin edge.
 * @param coincident Canonical skin vertices.
 * @returns Projection of one pose-space key or undefined without a port.
 */
export function prepareHumanLidSurface(
  side: IHumanLidRig.ISide,
  mesh: Pick<IAutoMovieConstructionRealization.IMesh,
    "positions" | "indices" | "coordinates" | "owners">,
  boundary: ReadonlyMap<number, number>,
  coincident: Int32Array,
): IHumanLidRig.ISide["surface"] {
  const margins: IHumanLidRig.ISide["margins"] = side.margins;
  if (margins === undefined || mesh.indices.length === 0) return undefined;
  const { positions, coordinates, indices, owners }: typeof mesh = mesh;
  const points: Map<number, IHumanLidPoint> = new Map();
  const host: Set<number> = new Set();
  const columns: Map<number, number[]> = new Map();
  const lining: Set<number> = new Set();
  const face: Map<number, AutoMovieVector3Tuple> = new Map();
  const skin: Uint8Array = new Uint8Array(coincident.length);
  const strip: Set<string> = new Set([
    humanEyelidPortBand("eye.pocket"), humanEyelidPortBand("eye.pocket.mirror"),
  ]);
  side.vertices.forEach((v: number, i: number): void => {
    const owner: string = owners[coordinates[3 * v]!]!;
    const gap: number = side.gaps[i]!;
    if (owner === "eye.pocket" || owner === "eye.pocket.mirror") lining.add(v);
    else if (strip.has(owner)) {
      const phase: number = coordinates[3 * v + 2]!;
      const row: number[] = columns.get(phase) ?? [];
      row.push(v);
      columns.set(phase, row);
    } else if (boundary.has(v)) host.add(v);
    else if (owner !== "trunk") return;
    const x: number = positions[3 * v]! - side.centre[0];
    const y: number = positions[3 * v + 1]! - side.centre[1];
    const z: number = positions[3 * v + 2]! - side.centre[2];
    const latitude: number = Math.atan2(z, Math.hypot(x, y));
    const elevation: number = Math.atan2(y, x);
    if (owner === "trunk" && !host.has(v)) {
      face.set(v, [latitude, elevation, gap]);
      skin[coincident[v]!] = 1;
    } else points.set(v, {
      rest: [x, y, z], gap, latitude, elevation,
      spread: 0, turn: 0, roll: 0, lift: 0,
    });
  });
  const matched: Map<number, number> = new Map();
  const splits: [number, number, number, number][] = [];
  const opening: Map<number, number> = new Map();
  const [centre, width]: [number, number] = prepareHumanLidSeam(
    margins, points, matched, splits, opening,
  );
  prepareHumanLidShelf(points, columns, coordinates, opening, width, host);
  const free: Uint8Array = new Uint8Array(coincident.length);
  for (const v of lining) free[coincident[v]!] = 1;
  const fixed: Map<number, number> = new Map();
  for (const v of opening.keys()) {
    const node: number = coincident[v]!;
    free[node] = 0;
    fixed.set(node, v);
  }
  for (const v of host) {
    const node: number = coincident[v]!;
    skin[node] = 0;
    fixed.set(node, v);
  }
  const inner: number[] = [];
  const exterior: number[] = [];
  for (let k: number = 0; k < indices.length; k += 3) {
    const a: number = indices[k]!;
    const b: number = indices[k + 1]!;
    const c: number = indices[k + 2]!;
    if (lining.has(a) && lining.has(b) && lining.has(c)) inner.push(a, b, c);
    else if (skin[coincident[a]!] || skin[coincident[b]!] || skin[coincident[c]!])
      exterior.push(a, b, c);
  }
  const shared: Set<number> = new Set(matched.keys());
  for (const [v] of splits) shared.add(v);
  const field: IHumanHarmonicField | null = prepareHumanHarmonicField(
    positions, inner, coincident, free, fixed,
  );
  if (field !== null)
    for (const key of ["spread", "turn"] as const) {
      const rhs: Float64Array = new Float64Array(field.nodes.length);
      field.boundary((i: number, v: number, weight: number): void => {
        rhs[i]! += weight * points.get(v)![key];
      });
      const values: Float64Array = field.solve(rhs);
      for (const v of lining) {
        const i: number = field.unknown[coincident[v]!]!;
        if (i >= 0) points.get(v)![key] = values[i]!;
      }
    }
  const cheek: IHumanHarmonicField | null = prepareHumanHarmonicField(
    positions, exterior, coincident, skin, fixed,
  );
  for (const v of face.keys())
    if (cheek === null || cheek.unknown[coincident[v]!]! < 0) face.delete(v);
  const extend: ReturnType<typeof prepareHumanLidExterior> | null = cheek === null
    ? null
    : prepareHumanLidExterior(side, positions, points, face, coincident, cheek);
  const chords: ReturnType<typeof prepareHumanLidChords> =
    prepareHumanLidChords(points, inner, opening, side.radius);
  const first: IHumanLidPoint = points.get(margins[0][0]!)!;
  const last: IHumanLidPoint = points.get(margins[0].at(-1)!)!;
  const rotation: ReturnType<typeof prepareHumanLidTurn> = prepareHumanLidTurn(first, last, centre);
  function project(
    samples: ReadonlyMap<number, IHumanLidSample>,
    radius: (x: number, y: number, z: number) => number,
    closure: number,
    pitch: number,
    carried: ReadonlyMap<number, IHumanLidShift>,
  ): void {
    const turn: ReturnType<typeof rotation> = rotation(pitch);
    const close: number = Math.max(0, closure);
    for (const [v, point] of points) {
      if (closure === 1 && shared.has(v)) continue;
      const p: AutoMovieVector3Tuple = samples.get(v)!.point;
      const latitude: number = point.latitude + close * point.spread;
      const elevation: number = point.elevation + closure * point.turn + close * point.roll;
      const cos: number = Math.cos(latitude);
      p[0] = cos * Math.cos(elevation);
      p[1] = cos * Math.sin(elevation);
      p[2] = Math.sin(latitude);
      turn(p);
      const distance: number = radius(...p) + point.gap + close * point.lift;
      for (let i: number = 0; i < 3; ++i) p[i]! *= distance;
    }
    if (closure === 1) {
      // Both arcs use the very same three-dimensional anchors. Chords
      // between anchors are straight in world space after the globe turn.
      for (const [v, source] of matched)
        samples.get(v)!.point = [...samples.get(source)!.point];
      for (const [v, a, b, f] of splits) {
        const p: AutoMovieVector3Tuple = samples.get(v)!.point;
        const x: AutoMovieVector3Tuple = samples.get(a)!.point;
        const y: AutoMovieVector3Tuple = samples.get(b)!.point;
        for (let i: number = 0; i < 3; ++i) p[i] = x[i]! + f * (y[i]! - x[i]!);
      }
    }
    chords(samples, radius);
    extend?.(samples, radius, carried);
  }
  return { vertices: new Set([...points.keys(), ...face.keys()]), project };
}
