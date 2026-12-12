import { prepareConstructionWarnings } from "../solid-construction/prepareConstructionWarnings";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieConstructionState,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionFrame,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { AutoMovieEngineConstructionSplitEdge } from "../../geometry/AutoMovieEngineConstructionSplitEdge";
import type { AutoMovieEngineConstructionSplitSeam } from "../../geometry/AutoMovieEngineConstructionSplitSeam";
import { AutoMovieEngineLoftChain } from "../../geometry/AutoMovieEngineLoftChain";
import { AutoMovieEngineLoftFrame } from "../../geometry/AutoMovieEngineLoftFrame";
import { AutoMovieEngineSolidBody } from "../../geometry/AutoMovieEngineSolidBody";
import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { CONSTRUCTION_VIEWS_SCALE } from "../solid-construction/CONSTRUCTION_VIEWS_SCALE";
import type { IConstructionSplitBoundary } from "../solid-construction/IConstructionSplitBoundary";
import { createConstructionSplitBoundary } from "../solid-construction/createConstructionSplitBoundary";
import { readSplitBandCycle } from "../solid-construction/readSplitBandCycle";
import { readSplitParentCycle } from "../solid-construction/readSplitParentCycle";
import { restoreConstructionState } from "../solid-construction/restoreConstructionState";
import { snapConstructionState } from "../solid-construction/snapConstructionState";
import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import type { IConstructionSplitRealizeFanChildrenItem } from "./IConstructionSplitRealizeFanChildrenItem";
import type { IConstructionSplitRealizeFanOrderedItem } from "./IConstructionSplitRealizeFanOrderedItem";
import type { IConstructionSplitRealizeRail } from "./IConstructionSplitRealizeRail";
import { bandRailCycle } from "./bandRailCycle";
import { basisConstructionSplitCompose } from "./basisConstructionSplitCompose";
import { carriedConstructionSplitEdge } from "./carriedConstructionSplitEdge";
import { constructionSplitRealizeAdmit } from "./constructionSplitRealizeAdmit";
import { constructionSplitRealizeCompose } from "./constructionSplitRealizeCompose";
import { constructionSplitRealizeFanLoop } from "./constructionSplitRealizeFanLoop";
import { constructionSplitRealizeGraded } from "./constructionSplitRealizeGraded";
import { constructionSplitRealizeRailJet } from "./constructionSplitRealizeRailJet";
import { constructionSplitRealizeRailOf } from "./constructionSplitRealizeRailOf";
import { createConstructionSplitSeam } from "./createConstructionSplitSeam";
import { fanConstructionSplitBand } from "./fanConstructionSplitBand";
import { profileKnotFromValley } from "./profileKnotFromValley";
import { prepareSplitRailVertices, type ISplitRailVertices } from "./prepareSplitRailVertices";
import { publishChildRail } from "./publishChildRail";
import { straightConstructionSplitSeam } from "./straightConstructionSplitSeam";

/*
 * Realize a split into more than two (`IAutoMovieConstructionSplit.outer`): the
 * host's open end divided by its nested seams into the children's loops, each
 * spanned to its child's rail by a band (`AutoMovieEngineConstructionSplitBand.fan`),
 * every arc's ring points, every seam's inner points and every rail shared
 * vertex for vertex between the faces that bound them.
 *
 * Each band gives a quarter of its columns to each seam it takes and the rest
 * to its arcs, so the two bands beside a seam read it at the same shares. A
 * broken premise restores the checkpoint and records one diagnostic under the
 * split's name, as a two-way split does.
 *
 * Every fork is one ring vertex, every seam point one vertex read by both its
 * bands, and every cycle names the face across each edge, so no vertex is
 * welded by distance and no child is kept without its siblings. Admission,
 * seams, children and bands come first, then one mutation block of vertices and
 * cycles, linear in children times columns. The body retains the ring, seam and
 * rail vertices, one face per band and its cycles; the checkpoint is released
 * when the node settles.
 */
export function constructionSplitRealizeFan(
  node: IAutoMovieConstructionSplit,
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  walk: (node: IAutoMovieConstructionNode) => void,
  report: (node: string, contract: string, detail: string, findings?: readonly IAutoMovieGeometryError[]) => void,
): void {
  walk(node.host);
  const hostIndex: number | undefined = state.faces.get(node.hostFace);
  const hostChain: IAutoMovieLoftChain | undefined = state.chains.get(
    node.hostFace,
  );
  if (hostIndex === undefined || hostChain === undefined)
    return report(
      node.name,
      "host face",
      `the host face ${node.hostFace} was not realized`,
    );
  const hostKind: "start" | "end" = node.hostEnd === "bottom" ? "start" : "end";
  if (
    node.hostCut === undefined &&
    AutoMovieEngineLoftChain.closed(hostChain, node.hostEnd)
  )
    return report(
      node.name,
      "split end",
      `the host face's ${node.hostEnd} end closes in a pole`,
    );
  if (AutoMovieEngineSolidBody.ended(body, hostIndex, hostKind))
    return report(
      node.name,
      "split end",
      `the host face's ${node.hostEnd} end is already cut away or shared`,
    );
  const snapshot: IAutoMovieConstructionState.ISnapshot =
    snapConstructionState(body, state);
  const observe: ReturnType<typeof prepareConstructionWarnings> =
    prepareConstructionWarnings(node.name, "split", report);
  function fail(
    detail: string | IAutoMovieResult.IFailure<unknown, IAutoMovieGeometryError>,
    prefix: string = "",
  ): void {
    if (typeof detail === "string") report(node.name, "split", detail);
    else for (const error of detail.errors)
      report(node.name, "split", prefix + error.reason, [error]);
    restoreConstructionState(body, state, snapshot);
  }
  try {
    const n: number = node.count;
    const q: number = n / 4;
    const turn: number = 2 * Math.PI;
    const step: number = turn / n;
    function clock(k: number): number {
      return k * step;
    }
    const hostFace: IAutoMovieSolidBody.IFace = body.faces[hostIndex]!;
    const nativeHost: IAutoMovieSolidSurface = hostFace.surface;
    const hostInto: 1 | -1 = node.hostEnd === "bottom" ? -1 : 1;
    const layer: IAutoMovieLoftChain.ILayer =
      hostChain.layers[
        node.hostEnd === "bottom" ? 0 : hostChain.layers.length - 1
      ]!;
    const frame: IAutoMovieLoftSectionFrame =
      layer.frame ?? AutoMovieEngineLoftFrame.horizontal(layer.y);
    const endNormal: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.scale(
        AutoMovieEngineSolidVector.cross(frame.v, frame.u),
        hostInto,
      ),
    );
    const hostBasis: IAutoMovieConstructionSplitCompose.IBasis | null =
      basisConstructionSplitCompose(frame, hostInto);
    const cutResult: IAutoMovieResult<IConstructionSplitBoundary, IAutoMovieGeometryError, null> | undefined =
      node.hostCut === undefined
        ? undefined
        : createConstructionSplitBoundary(
            node.hostCut,
            hostFace,
            hostChain,
            hostBasis,
            hostInto,
            n,
          );
    observe(cutResult);
    if (cutResult !== undefined && !cutResult.success)
      return fail(cutResult, "host cut: ");
    const cut: IConstructionSplitBoundary | undefined = cutResult?.value;
    const normal: AutoMovieVector3Tuple | null = cut?.normal ?? endNormal;
    if (normal === null) return fail("the host's end section has no plane");
    const host: IAutoMovieSolidSurface = cut?.surface ?? nativeHost;
    const hostStation: number =
      cut === undefined
        ? AutoMovieEngineLoftChain.station(hostChain, node.hostEnd)
        : 0;
    const hostAt: IConstructionSplitBoundary["at"] =
      cut?.at ?? (() => ({ success: true, value: hostStation }));

    // A composed end: the children are lofted first, and every seam's forks and plane and every rail follow from their skins.
    let admitted: IConstructionSplitRealizeFace[] | undefined;
    let derived: IAutoMovieConstructionSplitCompose.IDerived | undefined;
    if (node.compose !== undefined) {
      const made: ReturnType<typeof constructionSplitRealizeAdmit> = constructionSplitRealizeAdmit(
        node,
        body,
        state,
        snapshot,
        walk,
      );
      observe(made);
      if (!made.success) return fail(made);
      admitted = made.value;
      const composed: ReturnType<typeof constructionSplitRealizeCompose> = constructionSplitRealizeCompose(
        node,
        node.compose,
        host,
        hostStation,
        hostBasis,
        made.value,
      );
      observe(composed);
      if (!composed.success) return fail(composed, "compose: ");
      derived = composed.value;
    }

    // The seams, innermost first, each built once so both its bands read one curve.
    const seams: IAutoMovieConstructionSplit.ISeam[] = [
      {
        seam: node.seam,
        ...(node.profile === undefined ? {} : { profile: node.profile }),
      },
      ...(node.outer ?? []),
    ].map(
      (
        s: IAutoMovieConstructionSplit.ISeam,
        j: number,
      ): IAutoMovieConstructionSplit.ISeam =>
        derived === undefined
          ? s
          : {
              ...s,
              seam: {
                startPhaseRad: derived.seams[j]![0],
                endPhaseRad: derived.seams[j]![1],
              },
            },
    );
    const S: number = seams.length;
    const curves: IAutoMovieConstructionSplitSeam.ISeam[] = [];
    for (const [j, s] of seams.entries()) {
      const heading: AutoMovieVector3Tuple | undefined =
        s.profile?.heading ?? derived?.headings[j];
      // A composed end's seam is its children's valley (`IAutoMovieConstructionSplitCompose.IDerived.valleys`), already in mm.
      const made: ReturnType<
        typeof AutoMovieEngineConstructionSplitSeam.create
      > =
        derived !== undefined
          ? createConstructionSplitSeam({
              host,
              station: hostStation,
              into: hostInto,
              seam: s.seam,
              normal,
              knots: derived.valleys[j]!.map(profileKnotFromValley),
              ...(heading === undefined ? {} : { heading }),
            })
          : s.profile === undefined
            ? straightConstructionSplitSeam({
                host,
                station: hostStation,
                seam: s.seam,
                normal,
                ...(heading === undefined ? {} : { heading }),
              })
            : createConstructionSplitSeam({
                host,
                station: hostStation,
                into: hostInto,
                seam: s.seam,
                normal,
                knots: s.profile.knots.map(
                  ({
                    alongM,
                    depthM,
                  }: IAutoMovieConstructionSplit.IProfileKnot): IAutoMovieConstructionSplitSeam.IProfileKnotMm => ({
                    alongMm: alongM * CONSTRUCTION_VIEWS_SCALE,
                    depthMm: depthM * CONSTRUCTION_VIEWS_SCALE,
                  }),
                ),
                ...(heading === undefined ? {} : { heading }),
              });
      observe(made);
      if (!made.success) return fail(made, `seam ${j}: `);
      curves.push(made.value);
    }
    const corner: number =
      seams.find(
        (s: IAutoMovieConstructionSplit.ISeam): boolean =>
          s.profile !== undefined,
      )?.profile?.corner ?? 0;
    const reach: number | undefined = seams.find(
      (s: IAutoMovieConstructionSplit.ISeam): boolean =>
        s.profile !== undefined,
    )?.profile?.reach;
    const square: boolean =
      seams.find(
        (s: IAutoMovieConstructionSplit.ISeam): boolean =>
          s.profile !== undefined,
      )?.profile?.square === true;
    function a(j: number): number {
      return seams[j]!.seam.startPhaseRad;
    }
    function b(j: number): number {
      return seams[j]!.seam.endPhaseRad;
    }

    // Each child's loop: arcs in increasing host phase, seams between them (`IAutoMovieConstructionSplit.outer`). An arc names the fork it
    // starts at, `a` or `b` and its seam.
    interface IArc {
      kind: "arc";
      from: number;
      to: number;
      columns: number;
      fork: string;
    }
    interface ISeam {
      kind: "seam";
      index: number;
      forward: boolean;
      columns: number;
    }
    const plan: (IArc | ISeam)[][] = Array.from(
      { length: S + 1 },
      (_: unknown, c: number): (IArc | ISeam)[] =>
        c === 0
          ? [
              { kind: "arc", from: a(0), to: b(0), columns: 3 * q, fork: "a0" },
              { kind: "seam", index: 0, forward: false, columns: q },
            ]
          : c === S
            ? [
                {
                  kind: "arc",
                  from: b(S - 1),
                  to: a(S - 1) + turn,
                  columns: 3 * q,
                  fork: "b" + (S - 1),
                },
                { kind: "seam", index: S - 1, forward: true, columns: q },
              ]
            : [
                {
                  kind: "arc",
                  from: a(c),
                  to: a(c - 1),
                  columns: q,
                  fork: "a" + c,
                },
                { kind: "seam", index: c - 1, forward: true, columns: q },
                {
                  kind: "arc",
                  from: b(c - 1),
                  to: b(c),
                  columns: q,
                  fork: "b" + (c - 1),
                },
                { kind: "seam", index: c, forward: false, columns: q },
              ],
    );

    // The children, once the host's end and seams are admitted.
    if (admitted === undefined) {
      const made: ReturnType<typeof constructionSplitRealizeAdmit> = constructionSplitRealizeAdmit(
        node,
        body,
        state,
        snapshot,
        walk,
      );
      observe(made);
      if (!made.success) return fail(made);
      admitted = made.value;
    }
    const children: IConstructionSplitRealizeFanChildrenItem[] = [];
    for (const [c, child] of node.children.entries()) {
      const { index, surface, into, kind }: IConstructionSplitRealizeFace = admitted[c]!;
      const read: ReturnType<typeof constructionSplitRealizeRailOf> = constructionSplitRealizeRailOf(
        child,
        admitted[c]!,
        derived?.cuts[c],
        hostBasis,
        n,
      );
      observe(read);
      if (!read.success) return fail(read);
      const rail: IConstructionSplitRealizeRail = read.value;
      const bandResult: ReturnType<typeof fanConstructionSplitBand> = fanConstructionSplitBand(
        {
          name: child.band,
          host: { surface: host, station: hostStation, into: hostInto },
          child: {
            surface,
            station: rail.station,
            into,
            ...(rail.cut === undefined ? {} : { along: rail.at }),
          },
          stretches: plan[c]!.map(
            (s: IArc | ISeam): IAutoMovieConstructionSplitBand.IStretch =>
              s.kind === "arc"
                ? { kind: "arc", from: s.from, to: s.to, columns: s.columns }
                : {
                    kind: "seam",
                    curve: curves[s.index]!,
                    forward: s.forward,
                    columns: s.columns,
                  },
          ),
          corner,
          ...(reach === undefined ? {} : { reach }),
          ...(square ? { square } : {}),
          ...(child.crease === undefined ? {} : { crease: child.crease }),
          ...(child.correspondence === undefined
            ? {}
            : { correspondence: child.correspondence }),
        },
        n,
      );
      observe(bandResult);
      if (!bandResult.success)
        return fail(bandResult, `band ${child.band}: `);
      const band: typeof bandResult.value = bandResult.value;
      // A composed end's band reads its loop from its owners between columns too: the host's ring on an arc, the shared seam on a seam.
      const edgeResult: ReturnType<typeof AutoMovieEngineConstructionSplitEdge.carried> | undefined =
        rail.cut === undefined && cut === undefined
          ? undefined
          : carriedConstructionSplitEdge(
              band.surface,
              band.length,
              surface,
              constructionSplitRealizeRailJet(rail),
              band.childPhases,
              derived === undefined && cut === undefined
                ? undefined
                : constructionSplitRealizeFanLoop(
                    host,
                    hostStation,
                    plan[c]!.map(
                      (
                        s: IArc | ISeam,
                      ): IAutoMovieConstructionSplitBand.IStretch =>
                        s.kind === "arc"
                          ? {
                              kind: "arc",
                              from: s.from,
                              to: s.to,
                              columns: s.columns,
                            }
                          : {
                              kind: "seam",
                              curve: curves[s.index]!,
                              forward: s.forward,
                              columns: s.columns,
                            },
                    ),
                    n,
                  ),
            );
      // Without a rail or host cut there is no exact edge to refuse.
      observe(edgeResult);
      if (edgeResult !== undefined && !edgeResult.success)
        return fail(edgeResult, `band ${child.band}: `);
      const edge: IAutoMovieConstructionBandEdge | undefined =
        edgeResult === undefined ? undefined : edgeResult.value;
      children.push({
        index,
        surface,
        rail,
        kind,
        band,
        face: edge?.surface ?? band.surface,
        edge,
      });
    }

    interface IColumnItem {
      stretch: IArc | ISeam;
      j: number;
      previous: IArc | ISeam;
    }

    // Each band's column: its stretch and the index in it.
    const columns: IColumnItem[][] = plan.map(
      (
        stretches: (IArc | ISeam)[],
      ): IColumnItem[] =>
        stretches.flatMap(
          (
            stretch: IArc | ISeam,
            i: number,
          ): IColumnItem[] =>
            Array.from(
              { length: stretch.columns },
              (
                _: unknown,
                j: number,
              ): IColumnItem => ({
                stretch,
                j,
                previous:
                  stretches[(i - 1 + stretches.length) % stretches.length]!,
              }),
            ),
        ),
    );
    // Where a seam's share index `i` (from its fork `a`, 0..q) stands in a band: its column, or past its last column the next stretch's first.
    function shareColumn(c: number, seam: number, i: number): number | null {
      let k: number = 0;
      for (const stretch of plan[c]!) {
        if (stretch.kind === "seam" && stretch.index === seam) {
          const j: number = stretch.forward ? i : q - i;
          return k + j;
        }
        k += stretch.columns;
      }
      return null;
    }
    function beside(seam: number): [number, number] {
      return [seam, seam + 1];
    }

    // Shared vertices: ring points by arc and column (a fork is its arc's first), seam points by seam and share, rails per child.
    const mesh: IAutoMovieSolidMesh.IMesh = body.mesh;
    const hostOwner: number = AutoMovieEngineSolidMeshWrite.owner(
      mesh,
      nativeHost,
    );
    const hostStations: Map<number, number> = new Map();
    for (const child of children)
      for (const phase of child.band.phases) {
        if (phase === null || hostStations.has(phase)) continue;
        const station: ReturnType<typeof hostAt> = hostAt(phase);
        observe(station);
        if (!station.success) return fail(station, "host cut: ");
        hostStations.set(phase, station.value);
      }
    const ring: Map<string, number> = new Map();
    function ringVertex(fork: string, j: number, phi: number): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
      const key: string = fork + ":" + j;
      const kept: number | undefined = ring.get(key);
      if (kept !== undefined) return { success: true, value: kept };
      const cached: number | undefined = hostStations.get(phi);
      const station: ReturnType<typeof hostAt> = cached === undefined ? hostAt(phi) : { success: true, value: cached };
      if (!station.success) return station;
      const point: ReturnType<typeof nativeHost.jet> = nativeHost.jet(station.value, phi);
      if (!point.success)
        return { ...point, warnings: [...(station.warnings ?? []), ...(point.warnings ?? [])] };
      const index: number = AutoMovieEngineSolidMeshWrite.vertex(mesh, point.value.p, hostOwner, station.value, phi);
      ring.set(key, index);
      return { ...point, value: index, warnings: [...(station.warnings ?? []), ...(point.warnings ?? [])] };
    }
    // The fork an arc ends at is the first column of the arc that starts there.
    const arcs: IArc[] = plan.flatMap((stretches: (IArc | ISeam)[]): IArc[] =>
      stretches.flatMap((s: IArc | ISeam): IArc[] => s.kind === "arc" ? [s] : []),
    );
    function forkOf(phi: number): IAutoMovieResult<string, IAutoMovieGeometryError, null> {
      const at: IArc | undefined = arcs.find(
        (x: IArc): boolean =>
          Math.abs(
            ((((x.from - phi) % turn) + turn + Math.PI) % turn) - Math.PI,
          ) < 1e-12,
      );
      return at === undefined
        ? refuseGeometry("construction", "the fork does not start a fan arc", { path: "seam", value: phi })
        : { success: true, value: at.fork };
    }
    const seamPoints: Map<string, number> = new Map();
    const loops: number[][] = [];
    for (const [c, child] of children.entries()) {
      const vertices: number[] = [];
      for (const [k, { stretch, j, previous }] of columns[c]!.entries()) {
        if (stretch.kind === "arc") {
          const point: ReturnType<typeof ringVertex> = ringVertex(stretch.fork, j, child.band.phases[k]!);
          observe(point);
          if (!point.success) return fail(point, "host skin: ");
          vertices.push(point.value);
          continue;
        }
        if (j === 0 && previous.kind === "arc") {
          const named: ReturnType<typeof forkOf> = forkOf(previous.to);
          observe(named);
          if (!named.success) return fail(named, "fan: ");
          const point: ReturnType<typeof ringVertex> = ringVertex(named.value, 0, previous.to);
          observe(point);
          if (!point.success) return fail(point, "host skin: ");
          vertices.push(point.value);
          continue;
        }
        const i: number = stretch.forward ? j : q - j;
        const key: string = stretch.index + ":" + i;
        let vertex: number | undefined = seamPoints.get(key);
        if (vertex === undefined) {
          const face: IAutoMovieSolidSurface = cut === undefined ? child.band.surface : child.face;
          const phase: number = clock(k);
          const point: ReturnType<typeof face.jet> = face.jet(0, phase);
          observe(point);
          if (!point.success) return fail(point, "split seam: ");
          vertex = AutoMovieEngineSolidMeshWrite.vertex(
            mesh, point.value.p, AutoMovieEngineSolidMeshWrite.owner(mesh, face), 0, phase,
          );
          seamPoints.set(key, vertex);
        }
        vertices.push(vertex);
      }
      loops.push(vertices);
    }
    const rails: ISplitRailVertices[] = [];
    for (const child of children) {
      const rail: ReturnType<typeof prepareSplitRailVertices> = prepareSplitRailVertices(mesh, child, child.surface, turn);
      observe(rail);
      if (!rail.success) return fail(rail, "child rail: ");
      rails.push(rail.value);
    }

    // The band faces.
    const faces: number[] = children.map(
      (child: (typeof children)[number]): number =>
        body.faces.push({
          surface: child.face,
          stations: constructionSplitRealizeGraded(child.band.length, node.rows, child.band.loop),
          phases: Array.from({ length: n }, (_: unknown, k: number): number =>
            clock(k),
          ),
          cycles: [],
        }) - 1,
    );

    // The host's end cycle: every arc's columns in increasing host phase.
    const ordered: IConstructionSplitRealizeFanOrderedItem[] = children
      .flatMap(
        (_: (typeof children)[number], c: number): { c: number; k: number }[] =>
          columns[c]!.flatMap(
            (
              col: IColumnItem,
              k: number,
            ): { c: number; k: number }[] =>
              col.stretch.kind === "arc" ? [{ c, k }] : [],
          ),
      )
      .sort(
        (x: { c: number; k: number }, y: { c: number; k: number }): number =>
          children[x.c]!.band.phases[x.k]! - children[y.c]!.band.phases[y.k]!,
      );
    const parentCycle: IAutoMovieSolidCycle.ICycle = {
      kind: hostKind,
      vertices: ordered.map(
        ({ c, k }: { c: number; k: number }): number => loops[c]![k]!,
      ),
      chart: ordered.map(
        ({ c, k }: { c: number; k: number }): [number, number] => [
          hostStations.get(children[c]!.band.phases[k]!)!,
          children[c]!.band.phases[k]!,
        ],
      ),
      neighbours: ordered.map(
        ({
          c,
          k,
        }: {
          c: number;
          k: number;
        }): IAutoMovieSolidCycle.INeighbour => ({
          face: faces[c]!,
          from: [0, clock(k)],
          to: [0, clock(k + 1)],
        }),
      ),
    };
    hostFace.cycles.push(
      cut === undefined ? parentCycle : readSplitParentCycle(parentCycle, cut),
    );

    children.forEach((child: (typeof children)[number], c: number): void => {
      const loop: number[] = loops[c]!;
      const start: IAutoMovieSolidCycle.ICycle = {
        kind: "start",
        vertices: loop,
        chart: loop.map((_: number, k: number): [number, number] => [
          0,
          clock(k),
        ]),
        neighbours: loop.map(
          (_: number, k: number): IAutoMovieSolidCycle.INeighbour => {
            const { stretch }: IColumnItem = columns[c]![k]!;
            if (stretch.kind === "arc")
              return {
                face: hostIndex,
                from: [hostStations.get(child.band.phases[k]!)!, child.band.phases[k]!],
                to: [
                  hostStations.get(child.band.phases[k + 1]!)!,
                  child.band.phases[k + 1]!,
                ],
              };
            // On a seam: the same two points in the other band beside it.
            const j: number = columns[c]![k]!.j;
            const i1: number = stretch.forward ? j : q - j;
            const i2: number = stretch.forward ? j + 1 : q - j - 1;
            const [left, right]: [number, number] = beside(stretch.index);
            const other: number = c === left ? right : left;
            const otherStretch: ISeam = plan[other]!.flatMap(
              (s: IArc | ISeam): ISeam[] =>
                s.kind === "seam" && s.index === stretch.index ? [s] : [],
            )[0]!;
            const from: number = clock(shareColumn(other, stretch.index, i1)!);
            return {
              face: faces[other]!,
              from: [0, from],
              to: [0, from + (otherStretch.forward ? i2 - i1 : i1 - i2) * step],
            };
          },
        ),
      };
      body.faces[faces[c]!]!.cycles.push(
        cut === undefined ? start : readSplitBandCycle(start, hostIndex, cut),
        bandRailCycle(child, rails[c]!, n, clock),
      );

      publishChildRail(
        body,
        state,
        node.children[c]!.band,
        faces[c]!,
        child,
        rails[c]!,
        n,
        clock,
        turn,
      );
    });

    // Each seam's forks, the ring vertices its two arcs start at, are faired once the skin is drawn over a disc the declared share of the
    // seam's chord across (`IAutoMovieConstructionSplit.IProfile.fair`).
    seams.forEach((s: IAutoMovieConstructionSplit.ISeam, j: number): void => {
      const fair: number | [number, number] | undefined = s.profile?.fair;
      if (fair === undefined) return;
      const chord: number = AutoMovieEngineSolidVector.norm(
        AutoMovieEngineSolidVector.sub(curves[j]!.ends[1], curves[j]!.ends[0]),
      );
      const shares: [number, number] =
        typeof fair === "number" ? [fair, fair] : fair;
      (state.fairs ??= []).push(
        { vertices: [ring.get("a" + j + ":0")!], radius: shares[0] * chord },
        { vertices: [ring.get("b" + j + ":0")!], radius: shares[1] * chord },
      );
    });
  } catch (error: unknown) {
    restoreConstructionState(body, state, snapshot);
    throw error;
  }
}
