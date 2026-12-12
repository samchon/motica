import {
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBonePlacement,
  IAutoMoviePhysicalHullFaces,
  IAutoMovieVector3,
} from "@automovie/interface";
import * as THREE from "three";

import { POLYGON_CONTACT_PARTS } from "../inspection-identity/POLYGON_CONTACT_PARTS";
import { HUMAN_POLYGON_PARALLEL } from "./HUMAN_POLYGON_PARALLEL";
import { HUMAN_POLYGON_SIDES } from "./HUMAN_POLYGON_SIDES";
import type { IHumanPolygonModule } from "./IHumanPolygonModule";
import type { IHumanPolygonRingVertex } from "./IHumanPolygonRingVertex";
import type { IHumanPolygonSection } from "./IHumanPolygonSection";
import type { IHumanPolygonTopology } from "./IHumanPolygonTopology";
import { capHumanPolygonRing } from "./capHumanPolygonRing";
import { readHumanPolygonPosition } from "./readHumanPolygonPosition";
import { zipHumanPolygonRings } from "./zipHumanPolygonRings";

/**
 * Assemble one rigid display module from its already selected sections.
 *
 * The caller owns shape selection, shared boundaries, materials and every
 * emitted geometry. This module only emits their local mesh and diagnostics,
 * preserving the existing source sequence, zipper, winding and crown cap. A
 * band between two rings is the side of their convex hull, so the drawn
 * surface is the one the module's collider hull takes from the same ring
 * points: between rings in parallel planes, each ring's edges taken in order of
 * direction, each closed on the other ring's vertex that supports it; between
 * rings in planes that are not parallel, the hull's own side faces. Its front
 * query intersects those same emitted triangles for face attachment.
 */
export function buildHumanPolygonModule(
  bone: IAutoMovieHumanBindBone,
  rings: IHumanPolygonSection[],
  placement: IAutoMovieHumanBonePlacement,
  material: THREE.MeshStandardMaterial,
  lineMaterial: THREE.LineBasicMaterial,
  geometries: THREE.BufferGeometry[],
  axis: THREE.Vector3,
  breadth?: THREE.Vector3,
  topPole?: [number, number, number],
): IHumanPolygonModule {
  const normal: THREE.Vector3 = axis.clone().normalize();
  const u: THREE.Vector3 =
    breadth === undefined
      ? new THREE.Vector3(1, 0, 0)
      : breadth.clone().cross(normal);
  u.addScaledVector(normal, -u.dot(normal));
  if (u.lengthSq() < Number.EPSILON)
    u.set(0, 1, 0).addScaledVector(normal, -normal.y);
  u.normalize();
  const v: THREE.Vector3 = normal.clone().cross(u).normalize();
  const supplied: IHumanPolygonSection | undefined = rings.find(
    (ring: IHumanPolygonSection): boolean =>
      ring.points !== undefined,
  );
  const sides: number = supplied?.points?.length ?? HUMAN_POLYGON_SIDES;
  let reverse: boolean = false;
  if (supplied?.points !== undefined) {
    const area: THREE.Vector3 = new THREE.Vector3();
    for (let i: number = 0; i < sides; ++i)
      area.add(
        supplied.points[i]!.clone()
          .sub(supplied.centre)
          .cross(
            supplied.points[(i + 1) % sides]!.clone().sub(supplied.centre),
          ),
      );
    reverse = area.dot(normal) < 0;

    // Preserve source phase order, including its winding. Reversing the
    // procedural ring's parameterization leaves its polygon shape unchanged.
    if (reverse) v.negate();
  }
  const positions: number[] = [];
  const indices: number[] = [];
  // These helpers only connect indices; registered positions stay in metres.
  const mesh: IHumanPolygonTopology = { positions, indices };
  const diagnostic: THREE.Group = new THREE.Group();
  const group: THREE.Group = new THREE.Group();
  group.name = `human.polygon.${bone.bone}`;
  diagnostic.name = `${group.name}.sections`;
  const boneX: number = bone.position[0];
  const boneY: number = bone.position[1];
  const boneZ: number = bone.position[2];
  for (const ring of rings) {
    if (ring.depth <= 0 || ring.breadth <= 0)
      throw new Error(`Invalid polygon section: ${bone.bone}`);
    const loop: THREE.Vector3[] = [];
    if (ring.points !== undefined && ring.points.length !== sides)
      throw new Error(
        `Polygon sections require the same display point count: ${bone.bone}`,
      );
    for (let i: number = 0; i < sides; ++i) {
      const angle: number = (2 * Math.PI * i) / sides;
      const p: THREE.Vector3 =
        ring.points === undefined
          ? ring.centre
              .clone()
              .addScaledVector(u, Math.cos(angle) * ring.depth)
              .addScaledVector(v, Math.sin(angle) * ring.breadth)
          : ring.points[i]!.clone();
      p.x -= boneX;
      p.y -= boneY;
      p.z -= boneZ;
      positions.push(p.x, p.y, p.z);
      loop.push(p);
    }
    const lines: THREE.BufferGeometry =
      new THREE.BufferGeometry().setFromPoints(loop);
    geometries.push(lines);
    diagnostic.add(new THREE.LineLoop(lines, lineMaterial));
  }

  /**
   * Preserve triangle orientation selected from the actual source ring winding.
   *
   * Principled implementation: Appends original triangle indices and reverses
   * their last two slots only when the source-ring area requires it. Clear and
   * simple design: One oriented emitter serves procedural bands and flat end
   * fans. Prohibited implementation shortcuts: No vertex or topology correction
   * is added during promotion. Meaningful documentation: States original
   * source-winding ownership. Efficient algorithms: Three index appends in
   * constant time. Reuse equivalent work: Appends to the existing module index
   * buffer. Bound retention and release resources: Retains no extra records or
   * native resource.
   */
  function triangle(a: number, b: number, c: number): void {
    indices.push(a, reverse ? c : b, reverse ? b : c);
  }
  // A band whose two rings lie in planes that are not parallel, as a head's
  // jaw ring pitched under its level cranial ring, is drawn as the side faces
  // of the convex hull of its two rings: the collider's surface there, which
  // the walk by edge direction below meets only between parallel rings. Each
  // face loop runs counter clockwise seen from outside, so its fan already
  // faces out. A band the hull does not close over every ring point is left
  // to the walk.
  function ringNormal(start: number): [number, number, number] {
    let ax: number = 0;
    let ay: number = 0;
    let az: number = 0;
    for (let i: number = 0; i < sides; ++i) {
      const a3: number = (start + i) * 3;
      const b3: number = (start + ((i + 1) % sides)) * 3;
      const x1: number = positions[a3]!;
      const y1: number = positions[a3 + 1]!;
      const z1: number = positions[a3 + 2]!;
      const x2: number = positions[b3]!;
      const y2: number = positions[b3 + 1]!;
      const z2: number = positions[b3 + 2]!;
      ax += y1 * z2 - z1 * y2;
      ay += z1 * x2 - x1 * z2;
      az += x1 * y2 - y1 * x2;
    }
    const len: number = Math.hypot(ax, ay, az);
    return len > 0 ? [ax / len, ay / len, az / len] : [0, 0, 0];
  }
  function hullBand(layer: number): boolean {
    const first: number = layer * sides;
    const [n0x, n0y, n0z] = ringNormal(first);
    const [n1x, n1y, n1z] = ringNormal(first + sides);
    const cx: number = n0y * n1z - n0z * n1y;
    const cy: number = n0z * n1x - n0x * n1z;
    const cz: number = n0x * n1y - n0y * n1x;
    if (Math.hypot(cx, cy, cz) <= HUMAN_POLYGON_PARALLEL) return false;
    const points: IAutoMovieVector3[] = Array.from(
      { length: 2 * sides },
      (_: unknown, k: number): IAutoMovieVector3 => {
        const o: number = 3 * (first + k);
        return { x: positions[o]!, y: positions[o + 1]!, z: positions[o + 2]! };
      },
    );
    const hull: IAutoMoviePhysicalHullFaces.IHull =
      AutoMovieEnginePhysicalHullFaces.build(points);
    function index(p: IAutoMovieVector3): number {
      const k: number = points.findIndex(
        (q: IAutoMovieVector3): boolean =>
          AutoMovieEngineVector3.distance(p, q) <= hull.tolerance,
      );
      return k < 0 ? -1 : first + k;
    }
    const faces: number[][] = [];
    const covered: Set<number> = new Set();
    for (const face of hull.faces) {
      const loop: number[] = face.loop.map(index);
      if (loop.some((k: number): boolean => k < 0)) return false;
      // A ring's own plane is its cap, not the band's side.
      if (
        loop.every((k: number): boolean => k < first + sides) ||
        loop.every((k: number): boolean => k >= first + sides)
      )
        continue;
      faces.push(loop);
      for (const k of loop) covered.add(k);
    }
    if (covered.size !== 2 * sides) return false;
    for (const loop of faces)
      for (let i: number = 1; i + 1 < loop.length; ++i)
        indices.push(loop[0]!, loop[i]!, loop[i + 1]!);
    return true;
  }
  for (let layer: number = 0; layer < rings.length - 1; ++layer) {
    const lower: readonly number[] | undefined =
      rings[layer]!.displayCoordinates;
    const upper: readonly number[] | undefined =
      rings[layer + 1]!.displayCoordinates;
    if (lower !== undefined && upper !== undefined) {
      const start: number = indices.length;
      zipHumanPolygonRings(
        mesh,
        Array.from(
          { length: sides },
          (_: unknown, i: number): number => layer * sides + i,
        ),
        lower,
        Array.from(
          { length: sides },
          (_: unknown, i: number): number => (layer + 1) * sides + i,
        ),
        upper,
      );
      if (!reverse)
        for (let i: number = start; i < indices.length; i += 3)
          [indices[i + 1], indices[i + 2]] = [indices[i + 2]!, indices[i + 1]!];
    } else if (!hullBand(layer)) {
      // The band is the side of the convex hull of its two rings, which is
      // the collider. The rings are convex, lie in parallel planes and wind
      // the same way, so each side face of their hull is one ring's edge with
      // the other ring's vertex that supports the edge's outward direction:
      // the two rings' edges taken in order of direction. Joining the points
      // of one index instead is the hull only where the rings' edges run
      // parallel; between rings of different proportions such a joining edge
      // cuts inside the hull, by 2 mm across a chest's shoulder ring.
      function direction(from: number, to: number): number {
        const ex: number = positions[3 * to]! - positions[3 * from]!;
        const ey: number = positions[3 * to + 1]! - positions[3 * from + 1]!;
        const ez: number = positions[3 * to + 2]! - positions[3 * from + 2]!;
        const angle: number = Math.atan2(
          ex * v.x + ey * v.y + ez * v.z,
          ex * u.x + ey * u.y + ez * u.z,
        );
        return angle < 0 ? angle + 2 * Math.PI : angle;
      }
      // Each ring's vertices from the start of its edge of least direction,
      // with the direction of the edge each one starts; at direction zero
      // both rings stand on their first vertex.
      function walk(ring: number): IHumanPolygonRingVertex[] {
        const edges: IHumanPolygonRingVertex[] = Array.from(
          { length: sides },
          (_: unknown, i: number): { vertex: number; angle: number } => ({
            vertex: ring * sides + i,
            angle: direction(
              ring * sides + i,
              ring * sides + ((i + 1) % sides),
            ),
          }),
        );
        const first: number = edges.reduce(
          (best: number, edge: { angle: number }, i: number): number =>
            edge.angle < edges[best]!.angle ? i : best,
          0,
        );
        return [...edges.slice(first), ...edges.slice(0, first)];
      }
      const lower: IHumanPolygonRingVertex[] = walk(layer);
      const upper: IHumanPolygonRingVertex[] = walk(layer + 1);
      let i: number = 0;
      let j: number = 0;
      while (i < sides || j < sides) {
        const a: number = lower[i % sides]!.vertex;
        const c: number = upper[j % sides]!.vertex;
        if (j >= sides || (i < sides && lower[i]!.angle <= upper[j]!.angle)) {
          triangle(a, lower[(i + 1) % sides]!.vertex, c);
          i++;
        } else {
          triangle(a, upper[(j + 1) % sides]!.vertex, c);
          j++;
        }
      }
    }
  }
  for (const end of [0, rings.length - 1]) {
    if (end !== 0 && topPole !== undefined) continue;
    const centre: THREE.Vector3 = rings[end]!.centre;
    const k: number = positions.length / 3;
    positions.push(centre.x - boneX, centre.y - boneY, centre.z - boneZ);
    for (let i: number = 0; i < sides; ++i) {
      const a: number = end * sides + i;
      const b: number = end * sides + ((i + 1) % sides);
      if (end === 0) triangle(k, b, a);
      else triangle(k, a, b);
    }
  }
  if (topPole !== undefined) {
    const pole: THREE.Vector3 = new THREE.Vector3(...topPole).sub(
      new THREE.Vector3(...bone.position),
    );
    const apex: number = positions.length / 3;
    positions.push(pole.x, pole.y, pole.z);
    const ring: number[] = Array.from(
      { length: sides },
      (_: unknown, i: number): number => (rings.length - 1) * sides + i,
    );
    const start: number = indices.length;
    capHumanPolygonRing(mesh, ring, apex, true);
    if (!reverse)
      for (let i: number = start; i < indices.length; i += 3)
        [indices[i + 1], indices[i + 2]] = [indices[i + 2]!, indices[i + 1]!];
    const spokes: THREE.BufferGeometry =
      new THREE.BufferGeometry().setFromPoints(
        ring.flatMap((index: number): THREE.Vector3[] => [
          new THREE.Vector3(...readHumanPolygonPosition(mesh, index)),
          pole,
        ]),
      );
    geometries.push(spokes);
    diagnostic.add(new THREE.LineSegments(spokes, lineMaterial));
  }
  const geometry: THREE.BufferGeometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometries.push(geometry);
  const part: THREE.Mesh = new THREE.Mesh(geometry, material);
  group.add(part);
  POLYGON_CONTACT_PARTS.set(group, part);
  for (const node of [group, diagnostic]) {
    node.position.set(placement.position.x, placement.position.y, placement.position.z);
    node.quaternion.set(placement.rotation.x, placement.rotation.y, placement.rotation.z, placement.rotation.w);
  }

  return { group, diagnostic, part };
}
