import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanColliders,
  IAutoMoviePhysicalHullFaces,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanAuditPreparedShapes } from "./IHumanAuditPreparedShapes";
import type { IHumanAuditProbeBall } from "./IHumanAuditProbeBall";
import { prepareMotionHumanAuditShapes } from "./prepareMotionHumanAuditShapes";

/**
 * Prepare one collider segment as the segment other segments' probes are read
 * in: its shapes, then its placement of one pose.
 *
 * A reading may be handed an array to receive each probe's room: the most, over
 * the shapes, of the shape's bounding-sphere radius less the probe's distance
 * from its centre. A shape lies inside its bounding sphere, so a point's depth
 * in it is no more than its depth in the sphere, and the room bounds the
 * probe's depth from above where it is positive; it is a distance difference,
 * so it moves no faster than the probe and the segment move apart, which is
 * what a conservative-advancement certificate needs.
 * @param shapes The shapes of the segment the probes are read in, in its
 * frame.
 * @returns The reader, at the segment's placement, of how deep each probe of
 * another placed segment lies in it: the probes in that segment's frame, the
 * segment and the optional room array, giving metres per probe, zero outside.
 */
export function prepareMotionHumanAuditDepths(
  shapes: readonly IAutoMoviePhysicalShape[],
): (placed: IAutoMovieMotionHumanColliders.IPlaced) => (
  probes: readonly IAutoMovieVector3[],
  a: IAutoMovieMotionHumanColliders.IPlaced,
  room?: Float64Array,
) => Float64Array {
  const {
    balls,
    inverses,
    hulls,
    distances,
  }: IHumanAuditPreparedShapes = prepareMotionHumanAuditShapes(shapes);
  const shapeCount: number = shapes.length;
  return ({ pose }: IAutoMovieMotionHumanColliders.IPlaced) => {
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      pose.rotation,
    );
    return (
      probes: readonly IAutoMovieVector3[],
      a: IAutoMovieMotionHumanColliders.IPlaced,
      room?: Float64Array,
    ): Float64Array => {
      const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        inverse,
        a.pose.rotation,
      );
      const position: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.subtract(a.pose.position, pose.position),
      );
      const out: Float64Array = new Float64Array(probes.length);
      const rx: number = rotation.x;
      const ry: number = rotation.y;
      const rz: number = rotation.z;
      const rw: number = rotation.w;
      const posX: number = position.x;
      const posY: number = position.y;
      const posZ: number = position.z;
      for (let k: number = 0; k < probes.length; k++) {
        // The probe in the segment's frame: `position + rotation * probe`, in
        // the engine's own expressions (`readRotatedVector`, `AutoMovieEngineVector3.add`) on
        // components, so each value is the one the record forms gave.
        const probe: IAutoMovieVector3 = probes[k]!;
        const tx: number = 2 * (ry * probe.z - rz * probe.y);
        const ty: number = 2 * (rz * probe.x - rx * probe.z);
        const tz: number = 2 * (rx * probe.y - ry * probe.x);
        const lx: number = posX + (probe.x + rw * tx + (ry * tz - rz * ty));
        const ly: number = posY + (probe.y + rw * ty + (rz * tx - rx * tz));
        const lz: number = posZ + (probe.z + rw * tz + (rx * ty - ry * tx));
        let local: IAutoMovieVector3 | undefined;
        let deepest: number = 0;
        let roomy: number = -Infinity;
        for (let s: number = 0; s < shapeCount; s++) {
          const ball: IHumanAuditProbeBall = balls[s]!;
          const bx: number = lx - ball.centre.x;
          const by: number = ly - ball.centre.y;
          const bz: number = lz - ball.centre.z;
          const squared: number = bx * bx + by * by + bz * bz;
          // `AutoMovieEngineVector3.distance`: the square root wherever the square neither
          // underflows nor overflows, its own scaled form elsewhere.
          const ordinary: boolean = squared >= 2 ** -1000 && squared <= 2 ** 1000;
          // Monotonicity of sqrt proves the original outside comparison.
          if (room === undefined && ordinary && squared >= ball.outsideSquared)
            continue;
          const apart: number = ordinary
            ? Math.sqrt(squared)
            : AutoMovieEngineVector3.distance(
                (local ??= { x: lx, y: ly, z: lz }),
                ball.centre,
              );
          if (room !== undefined) roomy = Math.max(roomy, ball.radius - apart);
          if (apart >= ball.radius) continue;
          const distance: AutoMovieEnginePhysics.SegmentDistance | undefined =
            distances[s];
          if (distance !== undefined) {
            const point: IAutoMovieVector3 = (local ??= { x: lx, y: ly, z: lz });
            deepest = Math.max(deepest, -distance(point, point));
            continue;
          }
          const shapePos: IAutoMovieVector3 = shapes[s]!.transform.position;
          const unturn: IAutoMovieQuaternion = inverses[s]!;
          // The probe in the hull's frame: `unturn * (local - position)`.
          const vx: number = lx - shapePos.x;
          const vy: number = ly - shapePos.y;
          const vz: number = lz - shapePos.z;
          const ux: number = 2 * (unturn.y * vz - unturn.z * vy);
          const uy: number = 2 * (unturn.z * vx - unturn.x * vz);
          const uz: number = 2 * (unturn.x * vy - unturn.y * vx);
          const px: number = vx + unturn.w * ux + (unturn.y * uz - unturn.z * uy);
          const py: number = vy + unturn.w * uy + (unturn.z * ux - unturn.x * uz);
          const pz: number = vz + unturn.w * uz + (unturn.x * uy - unturn.y * ux);
          let inside: number = Infinity;
          const faces: readonly IAutoMoviePhysicalHullFaces.IFace[] = hulls[s]!;
          for (let f: number = 0; f < faces.length; ++f) {
            const face: IAutoMoviePhysicalHullFaces.IFace = faces[f]!;
            inside = Math.min(
              inside,
              face.offset -
                (face.normal.x * px + face.normal.y * py + face.normal.z * pz),
            );
            if (inside <= deepest) break;
          }
          if (inside !== Infinity) deepest = Math.max(deepest, inside);
        }
        out[k] = deepest;
        if (room !== undefined) room[k] = roomy;
      }
      return out;
    };
  };
}
