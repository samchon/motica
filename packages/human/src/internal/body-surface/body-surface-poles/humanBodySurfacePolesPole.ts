import type {
  IAutoMovieHumanSurfaceContext,
  IAutoMovieHumanSurfacePole,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import type { AutoMovieHumanBodySurfacePoles } from "../../../generation/AutoMovieHumanBodySurfacePoles";
import { humanLoftMeshBand } from "../../loft-sampling/loft-mesh/humanLoftMeshBand";
import { humanLoftMeshCap } from "../../loft-sampling/loft-mesh/humanLoftMeshCap";
import { humanLoftMeshGroup } from "../../loft-sampling/loft-mesh/humanLoftMeshGroup";
import { humanLoftMeshPosition } from "../../loft-sampling/loft-mesh/humanLoftMeshPosition";
import { humanLoftMeshVertices } from "../../loft-sampling/loft-mesh/humanLoftMeshVertices";
import { humanBodySurfaceReadCapHeight } from "../body-surface-read/humanBodySurfaceReadCapHeight";
import { humanBodySurfaceReadEndHeight } from "../body-surface-read/humanBodySurfaceReadEndHeight";
import { HUMAN_BODY_SURFACE_POLES_DOME } from "./HUMAN_BODY_SURFACE_POLES_DOME";
import { HUMAN_BODY_SURFACE_POLES_DOME_MOST } from "./HUMAN_BODY_SURFACE_POLES_DOME_MOST";
import { HUMAN_BODY_SURFACE_POLES_DOME_TURN } from "./HUMAN_BODY_SURFACE_POLES_DOME_TURN";

/**
 * Close a chain end with a fan to its pole.
 *
 * A calibrated pole is the recovered critical point (crown, fingertip) or a
 * provisional closure point; without one the end closes at its axis. Both
 * declared endpoint points take precedence over a calibrated fallback or the
 * regular-end axis. A retained cap has already been sampled by the loft
 * owner; its final tiny ring closes at this true tip station. A legacy
 * straight fan alone does not replay an original cap interval.
 *
 * @evidence contracts/common.md#principled-implementation Both pole and opposite are consumed as explicit endpoint point data before calibrated or axis fallbacks.
 * @evidence contracts/common.md#clear-and-simple-design One endpoint owner selects the point and keeps the existing fan/dome emission path.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not replace an original cap profile or promote a finite endpoint point to physical2 or G2 support.
 * @evidence contracts/common.md#meaningful-documentation States point precedence and the fan's distinct source-fidelity limit.
 * @evidence contracts/performance.md#efficient-algorithms Point selection adds one constant check to the existing bounded cap construction.
 * @evidence contracts/performance.md#reuse-equivalent-work Uses the producer's endpoint record without another source or recovered point.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The existing call-owned mesh owns emitted vertices; point selection introduces no retained resource.
 */
export function humanBodySurfacePolesPole(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  end: "top" | "bottom",
  ring: number[],
  domes: AutoMovieHumanBodySurfacePoles.DomeNormals,
  point: [number, number, number],
): void {
  const tip: number | null = humanBodySurfaceReadCapHeight(target, end);
  const y: number = tip ?? humanBodySurfaceReadEndHeight(target, end);
  const calibrated: IAutoMovieHumanSurfacePole | undefined =
    context.poles.get(target.name + ":" + end);

  humanLoftMeshGroup(
    context.mesh,
    target.name +
      "/" +
      (end === "top" ? target.layers.length - 2 : 0).toString(),
  );

  // A recovered critical point closes the chain with a rounded dome: each
  // ring vertex v runs to the apex p along the quarter ellipse
  // c + (v - c) cos(a) + (p - c) sin(a), a from 0 to pi/2, c the ring's
  // centroid. Its tangent at the ring points along c -> p, the chain's
  // own direction there, and at the apex it lies across it, so the tip is
  // round instead of the cone a direct fan draws (pointed fingertips and
  // toe tips). The ring is the dome base's (see domeBase), so the dome
  // replaces the fitted point rings. A provisional closure keeps the flat
  // fan.
  //
  // The profile x = r cos(a), y = h sin(a) turns its tangent by
  // r h / (r^2 sin^2 a + h^2 cos^2 a) per unit of a, at most max(r/h, h/r),
  // so the dome takes as many rings as keep each step's turn within
  // {@link DOME_TURN}, but no step shorter than the surface's chord
  // tolerance. Its points are not on the chain, so they carry the
  // dome's own normal, d/da x d/du of the quarter ellipse, rather than the
  // faceted mesh's.
  let last: number[] = ring;
  if (tip === null && calibrated?.critical === true) {
    const corners: [number, number, number][] = ring.map(
      (v: number): [number, number, number] =>
        humanLoftMeshPosition(context.mesh, v),
    );
    const c: [number, number, number] = [0, 1, 2].map(
      (k: number): number =>
        corners.reduce(
          (sum: number, q: [number, number, number]): number => sum + q[k]!,
          0,
        ) / corners.length,
    ) as [number, number, number];
    const radius: number =
      corners.reduce(
        (sum: number, q: [number, number, number]): number =>
          sum + Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]),
        0,
      ) / corners.length;
    const height: number = Math.hypot(
      point[0] - c[0],
      point[1] - c[1],
      point[2] - c[2],
    );
    const steep: number =
      radius > 0 && height > 0 ? Math.max(radius / height, height / radius) : 1;
    // A step shorter than the surface's own tolerance needs no splitting,
    // which keeps a flat crown or a sub-millimetre tip from taking dozens.
    const arc: number =
      (Math.PI / 2) * Math.sqrt((radius * radius + height * height) / 2);
    const count: number = Math.min(
      HUMAN_BODY_SURFACE_POLES_DOME_MOST,
      Math.max(
        HUMAN_BODY_SURFACE_POLES_DOME,
        Math.min(
          Math.ceil(
            ((Math.PI / 2) * steep) / HUMAN_BODY_SURFACE_POLES_DOME_TURN,
          ),
          Math.ceil(arc / context.tolerance),
        ),
      ),
    );
    const n: number = corners.length;
    for (let i: number = 1; i < count; i++) {
      const a: number = (Math.PI / 2) * (i / count);
      for (let k: number = 0; k < ring.length; k++)
        context.coordinates.push(context.indices.get(target.name)!, y, Infinity);
      const next: number[] = humanLoftMeshVertices(
        context.mesh,
        corners.map(
          (q: [number, number, number]): [number, number, number] =>
            [0, 1, 2].map(
              (k: number): number =>
                c[k]! +
                (q[k]! - c[k]!) * Math.cos(a) +
                (point[k]! - c[k]!) * Math.sin(a),
            ) as [number, number, number],
        ),
      );
      next.forEach((v: number, k: number): void => {
        const q: [number, number, number] = corners[k]!;
        const before: [number, number, number] = corners[(k + n - 1) % n]!;
        const after: [number, number, number] = corners[(k + 1) % n]!;
        const da: number[] = [0, 1, 2].map(
          (j: number): number =>
            -(q[j]! - c[j]!) * Math.sin(a) +
            (point[j]! - c[j]!) * Math.cos(a),
        );
        const du: number[] = [0, 1, 2].map(
          (j: number): number => (after[j]! - before[j]!) * Math.cos(a),
        );
        const normal: [number, number, number] = [
          du[1]! * da[2]! - du[2]! * da[1]!,
          du[2]! * da[0]! - du[0]! * da[2]!,
          du[0]! * da[1]! - du[1]! * da[0]!,
        ];
        const length: number = Math.hypot(...normal);
        if (length > 1e-12)
          domes.set(v, [
            normal[0] / length,
            normal[1] / length,
            normal[2] / length,
          ]);
      });
      if (end === "top") humanLoftMeshBand(context.mesh, last, next);
      else humanLoftMeshBand(context.mesh, next, last);
      last = next;
    }
  }

  context.coordinates.push(context.indices.get(target.name)!, y, Infinity);
  const apex: number = humanLoftMeshVertices(context.mesh, [point])[0]!;
  humanLoftMeshCap(context.mesh, last, apex, end === "top");
}
