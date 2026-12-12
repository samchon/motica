import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanBranchSplit,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import type { AutoMovieHumanBodySurfaceContact } from "../../../generation/AutoMovieHumanBodySurfaceContact";
import { humanBodyWebBuild } from "../../body-anatomy/body-web/humanBodyWebBuild";
import { humanLoftMeshPosition } from "../../loft-sampling/loft-mesh/humanLoftMeshPosition";
import { humanLoftMeshVertices } from "../../loft-sampling/loft-mesh/humanLoftMeshVertices";
import { humanBodySurfacePhasesArcVertices } from "../body-surface-phases/humanBodySurfacePhasesArcVertices";
import { humanBodySurfacePhasesOwnPhases } from "../body-surface-phases/humanBodySurfacePhasesOwnPhases";
import { humanBodySurfaceReadChain } from "../body-surface-read/humanBodySurfaceReadChain";
import { humanBodySurfaceReadEndHeight } from "../body-surface-read/humanBodySurfaceReadEndHeight";
import { humanBodySurfaceReadRingVertices } from "../body-surface-read/humanBodySurfaceReadRingVertices";
import type { IHumanBodySurfaceContactChild } from "./IHumanBodySurfaceContactChild";

/**
 * Generate an event's contact ring from its parent and hand out its arcs.
 *
 * The parent's end boundary becomes the whole ring; each child's adjacent
 * end becomes the vertices on its arcs, in ring order. Two children that part
 * at two pinches close across the same span between them, the crotch. Left
 * without vertices every band of both would fan onto its two ends, which
 * shades as a row of dents, so the span takes vertices at the ring's own
 * spacing, shared by both.
 *
 * An event marked as webs (`web`) does not hand out arcs: its children start
 * from their own sections past the webs, and the skin from the ring to those
 * sections, a saddle at every web, is built here by
 * {@link AutoMovieHumanBodyWeb}, each child's end being its own section's
 * vertices in ring order.
 */
export function humanBodySurfaceContact(
  context: IAutoMovieHumanSurfaceContext,
  event: IAutoMovieHumanBranchEvent,
  emitted: AutoMovieHumanBodySurfaceContact.IEmitted,
  parentPhases?: number[],
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const parent: IAutoMovieLoftChain = humanBodySurfaceReadChain(
    context,
    event.parent,
  );
  const parentEnd: "bottom" | "top" =
    event.direction === "down" ? "bottom" : "top";
  const childEnd: "bottom" | "top" =
    event.direction === "down" ? "top" : "bottom";

  const chosen: ReturnType<typeof humanBodySurfacePhasesOwnPhases> =
    parentPhases === undefined
      ? humanBodySurfacePhasesOwnPhases(context, parent)
      : { success: true, value: parentPhases };
  if (!chosen.success) return chosen;
  const phases: number[] = chosen.value;
  const start: number = context.mesh.positions.length;
  const coordinates: number = context.coordinates.length;
  const sampled: ReturnType<typeof humanBodySurfaceReadRingVertices> = humanBodySurfaceReadRingVertices(
    context,
    parent,
    humanBodySurfaceReadEndHeight(parent, parentEnd),
    phases,
  );
  const warnings: IAutoMovieGeometryError[] = [...(chosen.warnings ?? []), ...(sampled.warnings ?? [])];
  if (!sampled.success) return { ...sampled, warnings };
  const ring: number[] = sampled.value;
  function publishParent(): void {
    context.boundaries.set(parent.name + ":" + parentEnd, { kind: "own", ring });
  }

  const children: IHumanBodySurfaceContactChild[] = event.splits.map(
    (split: IAutoMovieHumanBranchSplit): IHumanBodySurfaceContactChild => ({
      name: split.child,
      arcs: split.arcs.map((arc: [number, number]): number[] =>
        humanBodySurfacePhasesArcVertices(ring, phases, arc),
      ),
    }),
  );

  // Children that start apart from the ring meet it through the webs' own
  // surface, each from its own section.
  if (event.web === true) {
    const built: ReturnType<typeof humanBodyWebBuild> = humanBodyWebBuild({
      mesh: context.mesh,
      coordinates: context.coordinates,
      chain: (name: string): IAutoMovieLoftChain =>
        humanBodySurfaceReadChain(context, name),
      index: (name: string): number => context.indices.get(name)!,
      parent,
      down: event.direction === "down",
      phase: new Map(
        ring.map((v: number, i: number): [number, number] => [v, phases[i]!]),
      ),
      shares: children,
    });
    if (built.warnings !== undefined) warnings.push(...built.warnings);
    if (!built.success) {
      // Only the prospective parent ring has been appended. The web emits
      // its own vertices after every dependent section has succeeded.
      context.mesh.positions.length = start;
      context.coordinates.length = coordinates;
      return { ...built, warnings };
    }
    publishParent();
    for (const c of children)
      context.boundaries.set(c.name + ":" + childEnd, {
        kind: "inherited",
        ring: built.value.rings.get(c.name)!,
      });
    emitted.webs.push(...built.value.construction);
    return { success: true, value: null, warnings };
  }
  publishParent();
  function whole(arcs: number[][]): boolean {
    return arcs.length === 1 && arcs[0]!.length === ring.length;
  }
  function span(arcs: number[][], k: number): [number, number] {
    return [arcs[k]![arcs[k]!.length - 1]!, arcs[(k + 1) % arcs.length]![0]!];
  }
  const spans: Map<string, [number, number]> = new Map();
  for (const child of children) {
    if (whole(child.arcs)) continue;
    for (const k of child.arcs.keys()) {
      const edge: [number, number] = span(child.arcs, k);
      spans.set(edge.join(":"), edge);
      for (const vertex of edge) emitted.pinned.add(vertex);
    }
  }
  const spacing: number =
    ring.reduce((sum: number, v: number, i: number): number => {
      const a: [number, number, number] = humanLoftMeshPosition(
        context.mesh,
        v,
      );
      const b: [number, number, number] = humanLoftMeshPosition(
        context.mesh,
        ring[(i + 1) % ring.length]!,
      );
      return sum + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }, 0) / ring.length;
  const bridges: Map<string, number[]> = new Map();
  // Both orientations share a single row of vertices. Walk the spans in
  // child order so their first orientation still owns the mesh numbering.
  for (const [name, [from, to]] of spans) {
    const reverse: string = `${to}:${from}`;
    if (!spans.delete(reverse)) continue;
    const a: [number, number, number] = humanLoftMeshPosition(
      context.mesh,
      from,
    );
    const b: [number, number, number] = humanLoftMeshPosition(context.mesh, to);
    const inner: number =
      Math.round(
        Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / spacing,
      ) - 1;
    const points: [number, number, number][] = Array.from(
      { length: Math.max(0, inner) },
      (_: unknown, i: number): [number, number, number] => {
        const f: number = (i + 1) / (inner + 1);
        return [
          a[0] + f * (b[0] - a[0]),
          a[1] + f * (b[1] - a[1]),
          a[2] + f * (b[2] - a[2]),
        ];
      },
    );
    points.forEach((): void => {
      context.coordinates.push(Infinity, Infinity, Infinity);
    });
    const vertices: number[] = humanLoftMeshVertices(context.mesh, points);
    bridges.set(name, vertices);
    bridges.set(reverse, [...vertices].reverse());
  }
  for (const c of children)
    context.boundaries.set(c.name + ":" + childEnd, {
      kind: "inherited",
      ring: whole(c.arcs)
        ? c.arcs[0]!
        : c.arcs.flatMap((arc: number[], k: number): number[] => [
            ...arc,
            ...(bridges.get(span(c.arcs, k).join(":")) ?? []),
          ]),
    });

  return { success: true, value: null, warnings };
}
