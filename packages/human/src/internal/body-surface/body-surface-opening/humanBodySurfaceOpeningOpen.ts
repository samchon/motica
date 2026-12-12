import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanBodyApertures,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanBranchSplit,
  IAutoMovieHumanConstructionPath,
  IAutoMovieHumanBodySurfaceLoft,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyStripAcross } from "../../body-anatomy/body-strip/humanBodyStripAcross";
import { humanEyelidSurfaceLoop } from "../../head/eyelid-surface/humanEyelidSurfaceLoop";
import { humanLoftMeshGroup } from "../../loft-sampling/loft-mesh/humanLoftMeshGroup";
import { humanLoftMeshVertices } from "../../loft-sampling/loft-mesh/humanLoftMeshVertices";
import { humanAperturePocketLoop } from "../../root-attachment/aperture-pocket/humanAperturePocketLoop";
import { humanApertureSeamDrawn } from "../../root-attachment/aperture-seam/humanApertureSeamDrawn";
import { humanApertureSpanKey } from "../../root-attachment/aperture-span/humanApertureSpanKey";
import { humanBodyRootsOrient } from "../../root-attachment/body-roots/humanBodyRootsOrient";
import { humanBodyRootsOutward } from "../../root-attachment/body-roots/humanBodyRootsOutward";
import { humanBodyRootsZip } from "../../root-attachment/body-roots/humanBodyRootsZip";
import { humanBodySurfaceLoftBoundaryLoops } from "../body-surface-loft/humanBodySurfaceLoftBoundaryLoops";
import { humanBodySurfaceLoftHoleEdge } from "../body-surface-loft/humanBodySurfaceLoftHoleEdge";
import { humanBodySurfaceReadChain } from "../body-surface-read/humanBodySurfaceReadChain";
import { humanBodySurfaceReadInterval } from "../body-surface-read/humanBodySurfaceReadInterval";

/**
 * Close one opening.
 *
 * @param context The surface's buffers, holes and roots.
 * @param prepared The opening.
 * @param span Its trim on its chains.
 * @param events The calibration's events, which name the rings chains share.
 */
export function humanBodySurfaceOpeningOpen(
  context: IAutoMovieHumanSurfaceContext,
  prepared: IAutoMovieHumanBodyApertures.IPrepared,
  span: IAutoMovieHumanApertureSpan.ISpan,
  events: readonly IAutoMovieHumanBranchEvent[],
): IAutoMovieResult<IAutoMovieHumanConstructionPath[], IAutoMovieGeometryError, null> {
  // A slit's rim is drawn on its chains as the line it closes on.
  const seam: typeof prepared.aperture.seam = prepared.aperture.seam;
  const drawn: ReturnType<typeof humanApertureSeamDrawn> =
    seam === undefined
      ? { success: true, value: span.points }
      : humanApertureSeamDrawn(
          span.points,
          seam,
          (name: string): IAutoMovieLoftChain =>
            humanBodySurfaceReadChain(context, name),
          (
            name: string,
            end: "bottom" | "top",
            t: number,
          ): IAutoMovieLoftChain | null =>
            beyond(context, events, name, end, t),
        );
  if (!drawn.success) return drawn;
  const points: IPoint[] = drawn.value;
  const warnings: IAutoMovieGeometryError[] = [...(drawn.warnings ?? [])];
  const single: boolean =
    span.chains.length === 1 &&
    points.every((p: IPoint): boolean => p.chain === span.chains[0]);
  const base: IAutoMovieLoftChain = humanBodySurfaceReadChain(
    context,
    span.chains[0]!,
  );
  const own: IPoint[] = points.filter(
    (p: IPoint): boolean => p.chain === base.name,
  );
  const middle: number =
    own.reduce((a: number, p: IPoint): number => a + p.s, 0) /
    Math.max(1, own.length);
  // The rim's vertices, each the surface at its own chain's chart point.
  const rim: AutoMovieVector3Tuple[] = [];
  for (const p of points) {
    const sampled: ReturnType<typeof AutoMovieEngineLoftPoint.point> = AutoMovieEngineLoftPoint.point(
      humanBodySurfaceReadChain(context, p.chain),
      p.s,
      p.t,
    );
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success) return { ...sampled, warnings };
    rim.push(sampled.value);
  }
  const normal: ReturnType<typeof humanBodyRootsOutward> = humanBodyRootsOutward(base, points[0]!.s, points[0]!.t);
  if (normal.warnings !== undefined) warnings.push(...normal.warnings);
  if (!normal.success) return { ...normal, warnings };
  const reference: typeof normal.value = normal.value;
  const lid: typeof prepared.lid = prepared.lid;
  const leavesRimOpen: boolean = lid === null && prepared.aperture.pocket! <= 0;
  const slopes: AutoMovieVector3Tuple[] = [];
  if (!leavesRimOpen) {
    // Each chain's unit tangent across the loop, away from the opening: the
    // loop's turning sense in that chain's chart, and the chord between the
    // nearest neighbours the chain has a chart point for.
    const senses: Map<string, number> = new Map();
    for (const [name, loop] of span.loops) {
      const area: number = loop.reduce(
        (a: number, p: [number, number], i: number): number => {
          const q: [number, number] = loop[(i + 1) % loop.length]!;
          return a + p[1] * q[0] - q[1] * p[0];
        },
        0,
      );
      senses.set(name, area >= 0 ? 1 : -1);
    }
    const n: number = points.length;
    for (const [i, p] of points.entries()) {
      function near(direction: number): [number, number] {
        for (let k: number = 1; k < n; k++) {
          const c: [number, number] | null = chartOn(
            points[(i + direction * k + n * k) % n]!,
            p.chain,
          );
          if (c !== null) return c;
        }
        return [p.s, p.t];
      }
      const a: [number, number] = near(-1);
      const b: [number, number] = near(1);
      const sense: number = senses.get(p.chain) ?? senses.get(base.name) ?? 1;
      const across: ReturnType<typeof humanBodyStripAcross> = humanBodyStripAcross(
        humanBodySurfaceReadChain(context, p.chain),
        p.s,
        p.t,
        sense * (b[0] - a[0]),
        -sense * (b[1] - a[1]),
      );
      if (across.warnings !== undefined) warnings.push(...across.warnings);
      if (!across.success) return { ...across, warnings };
      slopes.push(across.value.tangent);
    }
  }

  function flat(p: readonly number[]): AutoMovieVector2Tuple {
    return [
      p[0]! * prepared.outline.lateral[0] +
        p[1]! * prepared.outline.lateral[1] +
        p[2]! * prepared.outline.lateral[2],
      p[0]! * prepared.outline.up[0] +
        p[1]! * prepared.outline.up[1] +
        p[2]! * prepared.outline.up[2],
    ];
  }
  const rimChart: AutoMovieVector2Tuple[] = single
    ? points.map((p: IPoint): AutoMovieVector2Tuple => [p.s, p.t])
    : rim.map(flat);
  let boundary: IAutoMovieHumanBodySurfaceLoft.HoleEdgeResult;
  if (single)
    boundary = humanBodySurfaceLoftHoleEdge(
      context,
      base.name,
      span.loops.get(base.name)!,
    );
  else {
    // The span may own a hole cut across two chains.
    const key: string = span.chains.length > 1
      ? humanApertureSpanKey(prepared.aperture.name)
      : base.name;
    const result: ReturnType<typeof spanEdge> = spanEdge(context, key, rimChart, flat);
    if (result.warnings !== undefined) warnings.push(...result.warnings);
    if (!result.success) return { ...result, warnings };
    boundary = result.value;
  }
  const [edge, charts]: IAutoMovieHumanBodySurfaceLoft.HoleEdgeResult = boundary;
  humanLoftMeshGroup(
    context.mesh,
    humanBodySurfaceReadInterval(base, middle, middle),
  );
  context.rims.set(prepared.aperture.name, rim);
  const ring: number[] = humanLoftMeshVertices(context.mesh, rim);
  for (const p of points)
    context.coordinates.push(
      context.indices.get(p.chain)!,
      p.s,
      ((p.t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
    );
  humanBodyRootsOrient(context.mesh, reference, (): void =>
    humanBodyRootsZip(
      context.mesh,
      ring,
      rimChart,
      edge,
      charts,
      single ? undefined : Infinity,
    ),
  );
  if (leavesRimOpen) return { success: true, value: [], warnings };

  let construction: IAutoMovieHumanConstructionPath[] = [];
  function emit(_: string, ...corners: number[]): void {
    context.mesh.indices.push(...corners);
  }
  humanBodyRootsOrient(context.mesh, reference, (): void => {
    construction =
      lid !== null
        ? humanEyelidSurfaceLoop(
            context.mesh,
            lid,
            ring,
            slopes,
            emit,
          )
        : humanAperturePocketLoop(
            context.mesh,
            prepared.aperture,
            ring,
            rim,
            slopes,
            emit,
          );
  });

  // Vertices the closure added carry no loft coordinates.
  while (context.coordinates.length < context.mesh.positions.length)
    context.coordinates.push(Infinity);
  return { success: true, value: construction, warnings };
}

/**
 * The chain beyond an end of a chain through the ring they share: past a
 * parent's contact layer the child whose arc of the ring holds the phase,
 * past a child's inherited end the parent.
 */
function beyond(
  context: IAutoMovieHumanSurfaceContext,
  events: readonly IAutoMovieHumanBranchEvent[],
  name: string,
  end: "bottom" | "top",
  t: number,
): IAutoMovieLoftChain | null {
  const two: number = 2 * Math.PI;
  const phase: number = ((t % two) + two) % two;
  function holds(arc: [number, number]): boolean {
    return arc[0] <= arc[1]
      ? arc[0] <= phase && phase <= arc[1]
      : phase >= arc[0] || phase <= arc[1];
  }
  for (const e of events) {
    const contact: "bottom" | "top" =
      e.direction === "down" ? "bottom" : "top";
    if (e.parent === name && end === contact) {
      const child: string | undefined = e.splits.find(
        (sp: IAutoMovieHumanBranchSplit): boolean =>
          context.chains.has(sp.child) && sp.arcs.some(holds),
      )?.child;
      return child === undefined
        ? null
        : humanBodySurfaceReadChain(context, child);
    }
    const childEnd: "bottom" | "top" =
      contact === "bottom" ? "top" : "bottom";
    if (
      end === childEnd &&
      e.splits.some(
        (sp: IAutoMovieHumanBranchSplit): boolean => sp.child === name,
      )
    )
      return humanBodySurfaceReadChain(context, e.parent);
  }
  return null;
}

/**
 * A point's chart on a chain: its own, its copy on the shared ring, or null.
 */
function chartOn(p: IPoint, name: string): [number, number] | null {
  if (p.chain === name) return [p.s, p.t];
  if (p.also?.chain === name) return [p.also.s, p.also.t];
  return null;
}

/**
 * The hole round a rim on more than one chain: the closed edge of the
 * cells left under the hole's key nearest the rim, as vertices and their
 * places in the opening's plane, each read from the surface at the vertex's
 * own chain and chart point.
 */
function spanEdge(
  context: IAutoMovieHumanSurfaceContext,
  key: string,
  rim: readonly [number, number][],
  flat: (p: readonly number[]) => [number, number],
): IAutoMovieResult<IAutoMovieHumanBodySurfaceLoft.HoleEdgeResult, IAutoMovieGeometryError, null> {
  const found: IAutoMovieHumanSurfaceContext.IHolesEntry | undefined =
    context.holes.get(key);
  if (found === undefined) throw new Error(`Hole ${key} was not left`);
  // The hoisted reader below sees the hole the refusal established.
  const hole: IAutoMovieHumanSurfaceContext.IHolesEntry = found;
  const centre: [number, number] = rim.reduce(
    (a: [number, number], p: [number, number]): [number, number] => [
      a[0] + p[0] / rim.length,
      a[1] + p[1] / rim.length,
    ],
    [0, 0],
  );
  const loops: IAutoMovieHumanBodySurfaceLoft.HoleEdgeResult[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  for (const loop of humanBodySurfaceLoftBoundaryLoops(hole.cells)) {
    const charts: ReturnType<typeof flat>[] = [];
    for (const v of loop) {
      const [s, t]: AutoMovieVector2Tuple = hole.charts.get(v)!;
      const sampled: ReturnType<typeof AutoMovieEngineLoftPoint.point> = AutoMovieEngineLoftPoint.point(
        humanBodySurfaceReadChain(context, hole.owners.get(v)!),
        s,
        t,
      );
      if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
      if (!sampled.success) return { ...sampled, warnings };
      charts.push(flat(sampled.value));
    }
    loops.push([loop, charts]);
  }
  function distance(charts: [number, number][]): number {
    return (
      charts.reduce(
        (a: number, p: [number, number]): number =>
          a + Math.hypot(p[0] - centre[0], p[1] - centre[1]),
        0,
      ) / charts.length
    );
  }
  const edge: [number[], [number, number][]] | undefined = loops.sort(
    (
      a: [number[], [number, number][]],
      b: [number[], [number, number][]],
    ): number => distance(a[1]) - distance(b[1]),
  )[0];
  if (edge === undefined)
    throw new Error(`Hole ${key} has no edge near its rim`);
  return { success: true, value: edge, warnings };
}

type IPoint = IAutoMovieHumanApertureSpan.IPoint;
