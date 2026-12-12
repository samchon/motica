import {
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieHumanCanonicalBody,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieRenderHumanPolygon } from "@automovie/render";
import * as THREE from "three";

import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import { colliderCaseExterior } from "./internal/colliderCaseExterior";
import { colliderCaseInside } from "./internal/colliderCaseInside";
import { colliderCaseNearest } from "./internal/colliderCaseNearest";

/*
 * Capture cases of the polygon man's colliders against its drawn surface
 * (`colliders-<body>`), one for each body of `MotionBodies.SWEEP`: the body
 * stands at its T-pose rest, where the contact profile's shapes are placed by
 * each segment's neutral transform and the drawing by each joint's rest
 * position, and the two are measured against each other in both directions.
 *
 * A segment whose shapes are all hulls is built from the rings the drawing is
 * lofted through, so its verdicts are those of one surface: every drawn vertex
 * lies on one of the segment's hulls within 10 micrometres (the single
 * precision of the mesh buffer over a two metre body), every drawn edge
 * midpoint and triangle centroid within 3 mm of one, and every sampled point of
 * the compound hull's exposed faces within 3 mm of the drawn triangles. The 3 mm is the
 * fidelity the contact laws rely on: a hull of two rings of different
 * proportions may join one ring's corner to the next ring's neighbouring corner
 * where the drawing folds the quad of matching corners.
 *
 * A finger phalanx keeps a capsule, which a curl needs for its closed form
 * contact, so it is an approximation of the drawn eight-sided prism and is held
 * to the same 3 mm in both directions: no drawn vertex more than 3 mm outside
 * the capsule, and no sampled point of the capsule more than 3 mm outside every
 * drawn mesh. A drawn vertex inside the capsule is not counted by itself, as a
 * prism's end cap is buried in the joint it shares with the next phalanx; a
 * capsule fatter than its finger fails the second direction.
 *
 * Only the centre and the left side are measured, the body being built
 * mirrored.
 * Parameter names: The bodies measured.
 * Parameter only: The harness's name filter; every case when absent.
 * Returns: The cases, each built as it is read.
 */
export function* colliderCases(
  names: readonly string[] = MotionBodies.SWEEP,
  only?: (name: string) => boolean,
): Iterable<IMotionCaptureCase> {
  for (const name of names) {
    if (only !== undefined && !only(`colliders-${name}`)) continue;
    const body: IAutoMovieHumanCanonicalBody.IBody =
      MotionBodies.population(name).body;
    const drawing: AutoMovieRenderHumanPolygon.IDrawing =
      AutoMovieRenderHumanPolygon.build(
        AutoMovieHumanCanonicalBody.display(body),
        { profile: body.profile },
      );
    const meshes: IMesh[] = [];
    for (const joint of body.joints) {
      const part: THREE.Mesh | undefined = drawing.parts.get(joint.bone);
      if (part === undefined || joint.bone.startsWith("right")) continue;
      const positions:
        | THREE.BufferAttribute
        | THREE.InterleavedBufferAttribute =
        part.geometry.getAttribute("position");
      const index: THREE.BufferAttribute = part.geometry.getIndex()!;
      // Human's frame and the canonical frame differ by (x, y, z) -> (z, y, x).
      function corner(i: number): THREE.Vector3 {
        return new THREE.Vector3(
          positions.getZ(i) + joint.position[0],
          positions.getY(i) + joint.position[1],
          positions.getX(i) + joint.position[2],
        );
      }
      const triangles: THREE.Triangle[] = [];
      for (let i: number = 0; i < index.count; i += 3)
        triangles.push(
          new THREE.Triangle(
            corner(index.getX(i)),
            corner(index.getX(i + 1)),
            corner(index.getX(i + 2)),
          ),
        );
      meshes.push({ joint: joint.bone, carrier: joint.carrier, triangles });
    }
    drawing.dispose();

    const worst: Record<ColliderCasesWorstEntry, IWorst> = {
      vertex: { value: 0, where: "none" },
      band: { value: 0, where: "none" },
      face: { value: 0, where: "none" },
      digit: { value: 0, where: "none" },
    };
    function note(slot: IWorst, value: number, where: string): void {
      if (value > slot.value) {
        slot.value = value;
        slot.where = where;
      }
    }
    const left: IAutoMoviePhysicalSegment[] = body.profile.segments.filter(
      (segment: IAutoMoviePhysicalSegment): boolean =>
        !segment.bone.startsWith("right"),
    );
    const placed = new Map(left.map((segment: IAutoMoviePhysicalSegment) => [
      segment.bone,
      segment.shapes.map((shape: IAutoMoviePhysicalShape) =>
        AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(segment.neutral)),
    ] as const));
    function hulled(segment: IAutoMoviePhysicalSegment): boolean {
      return segment.shapes.every(
        (shape: IAutoMoviePhysicalShape): boolean => shape.kind === "hull",
      );
    }

    // The drawing against its colliders.
    for (const mesh of meshes) {
      const found: IAutoMoviePhysicalSegment | undefined = left.find(
        (s: IAutoMoviePhysicalSegment): boolean => s.bone === mesh.carrier,
      );
      if (found === undefined)
        throw new Error(`The drawn ${mesh.joint} has no collider segment`);
      const segment: IAutoMoviePhysicalSegment = found;
      // Each shape's distance reader, prepared once with the segment's pose.
      const distances: readonly AutoMovieEnginePhysics.SegmentDistance[] =
        placed.get(segment.bone)!;
      function off(p: THREE.Vector3): number {
        return Math.min(
          ...distances.map(
            (distance: AutoMovieEnginePhysics.SegmentDistance): number =>
              Math.abs(distance(p, p)),
          ),
        );
      }
      // How far a drawn point stands outside every shape of the segment; a
      // prism's end cap lies inside the rounded end of its capsule, buried in
      // the neighbouring phalanx, and is no surface.
      function proud(p: THREE.Vector3): number {
        return Math.max(
          0,
          Math.min(
            ...distances.map(
              (distance: AutoMovieEnginePhysics.SegmentDistance): number =>
                distance(p, p),
            ),
          ),
        );
      }
      for (const triangle of mesh.triangles) {
        const corners: THREE.Vector3[] = [triangle.a, triangle.b, triangle.c];
        for (const p of corners)
          if (hulled(segment)) note(worst.vertex, off(p), mesh.joint);
          else note(worst.digit, proud(p), mesh.joint);
        if (!hulled(segment)) continue;
        corners.forEach((p: THREE.Vector3, i: number): void => {
          note(
            worst.band,
            off(p.clone().lerp(corners[(i + 1) % 3]!, 0.5)),
            mesh.joint,
          );
        });
        note(
          worst.band,
          off(triangle.getMidpoint(new THREE.Vector3())),
          mesh.joint,
        );
      }
    }

    // The colliders against the drawing.
    const every: THREE.Triangle[] = meshes.flatMap(
      (mesh: IMesh): THREE.Triangle[] => mesh.triangles,
    );
    for (const segment of left) {
      const own: THREE.Triangle[] = meshes
        .filter((mesh: IMesh): boolean => mesh.carrier === segment.bone)
        .flatMap((mesh: IMesh): THREE.Triangle[] => mesh.triangles);
      const hulls: readonly (AutoMovieEnginePhysics.SegmentDistance | undefined)[] =
        placed.get(segment.bone)!.map((distance, index) =>
          segment.shapes[index]!.kind === "hull" ? distance : undefined);
      for (const [index, shape] of segment.shapes.entries())
        for (const p of samples(segment.neutral, shape, (point, normal): boolean =>
          colliderCaseExterior(hulls, index, point, normal, PRECISION)))
          if (shape.kind === "hull")
            note(worst.face, colliderCaseNearest(p, own), shape.id);
          else if (!colliderCaseInside(p, every))
            note(worst.digit, colliderCaseNearest(p, every), segment.bone);
    }

    function verdict(
      label: string,
      slot: IWorst,
      bound: number,
    ): IMotionCaptureCase.IVerdict {
      return {
        name: label,
        passed: slot.value <= bound,
        detail: `${(slot.value * 1000).toFixed(3)} mm at ${slot.where}`,
      };
    }
    yield {
      name: `colliders-${name}`,
      times: [{ time: 0, label: "rest" }],
      performers: [
        {
          id: "a",
          body,
          pose: (): IAutoMoviePose => ({
            skeleton: body.skeleton.id,
            root: null,
            joints: [],
          }),
        },
      ],
      verdicts: [
        verdict(
          "every drawn vertex of a hull segment lies on its collider within 0.010 mm",
          worst.vertex,
          PRECISION,
        ),
        verdict(
          "every drawn band lies within 3 mm of its hull collider",
          worst.band,
          FIDELITY,
        ),
        verdict(
          "every hull collider face lies within 3 mm of its drawn mesh",
          worst.face,
          FIDELITY,
        ),
        verdict(
          "every phalanx capsule and its drawn finger lie within 3 mm of each other",
          worst.digit,
          FIDELITY,
        ),
      ],
    };
  }
}

/*
 * The alternatives of `ColliderCasesWorstEntry`'s site.
 */
type ColliderCasesWorstEntry = "vertex" | "band" | "face" | "digit";

/*
 * One drawn module's triangles at the T-pose rest, canonical metres.
 */
interface IMesh {
  /*
   * The drawn Human joint.
   */
  joint: string;

  /*
   * The rig bone that carries it.
   */
  carrier: string;

  /*
   * Its triangles.
   */
  triangles: THREE.Triangle[];
}

/*
 * A largest measured gap and where it was found.
 */
interface IWorst {
  /*
   * Metres.
   */
  value: number;

  /*
   * The joint, bone or shape.
   */
  where: string;
}

/*
 * The single precision of a mesh buffer over a two metre body, metres.
 */
const PRECISION: number = 1e-5;

/*
 * How far a collider and the drawn surface may lie apart between shared
 * vertices, metres.
 */
const FIDELITY: number = 3e-3;

/*
 * Points on a shape's surface, canonical metres: a hull's face centres, corners
 * and a four step fan over each face; a capsule's caps by latitude and
 * longitude and its side at eighths of its length.
 */
function samples(
  pose: IAutoMovieRigidTransform,
  shape: IAutoMoviePhysicalShape,
  exposed: (point: IAutoMovieVector3, normal: IAutoMovieVector3) => boolean,
): THREE.Vector3[] {
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    pose.position,
    AutoMovieEngineQuaternion.rotateVector(
      pose.rotation,
      shape.transform.position,
    ),
  );
  const rotation = AutoMovieEngineQuaternion.multiply(
    pose.rotation,
    shape.transform.rotation,
  );
  const out: THREE.Vector3[] = [];
  function push(local: IAutoMovieVector3, normal?: IAutoMovieVector3): void {
    const p: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      centre,
      AutoMovieEngineQuaternion.rotateVector(rotation, local),
    );
    if (normal === undefined || exposed(p, normal))
      out.push(new THREE.Vector3(p.x, p.y, p.z));
  }
  if (shape.kind === "hull") {
    for (const face of AutoMovieEnginePhysicalHullFaces.build(shape.points)
      .faces) {
      const normal: IAutoMovieVector3 =
        AutoMovieEngineQuaternion.rotateVector(rotation, face.normal);
      let middle: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      for (const p of face.loop)
        middle = AutoMovieEngineVector3.add(
          middle,
          AutoMovieEngineVector3.scale(p, 1 / face.loop.length),
        );
      push(middle, normal);
      face.loop.forEach((p: IAutoMovieVector3, i: number): void => {
        const q: IAutoMovieVector3 = face.loop[(i + 1) % face.loop.length]!;
        for (let a: number = 1; a <= 4; a++)
          for (let b: number = 0; b <= a; b++) {
            const wp: number = (a - b) / 4;
            const wq: number = b / 4;
            push(
              AutoMovieEngineVector3.add(
                AutoMovieEngineVector3.scale(middle, 1 - wp - wq),
                AutoMovieEngineVector3.add(
                  AutoMovieEngineVector3.scale(p, wp),
                  AutoMovieEngineVector3.scale(q, wq),
                ),
              ),
              normal,
            );
          }
      });
    }
    return out;
  }
  if (shape.kind !== "capsule")
    throw new Error(`A ${shape.kind} collider is not sampled here`);
  const { radius, halfLength } = shape;
  for (let i: number = 0; i <= 24; i++) {
    const latitude: number = -Math.PI / 2 + (Math.PI * i) / 24;
    for (let k: number = 0; k < 16; k++) {
      const longitude: number = (2 * Math.PI * k) / 16;
      push({
        x: Math.cos(latitude) * Math.cos(longitude) * radius,
        y: Math.sign(latitude) * halfLength + Math.sin(latitude) * radius,
        z: Math.cos(latitude) * Math.sin(longitude) * radius,
      });
    }
  }
  for (let i: number = 1; i < 8; i++)
    for (let k: number = 0; k < 16; k++) {
      const longitude: number = (2 * Math.PI * k) / 16;
      push({
        x: Math.cos(longitude) * radius,
        y: -halfLength + (2 * halfLength * i) / 8,
        z: Math.sin(longitude) * radius,
      });
    }
  return out;
}
