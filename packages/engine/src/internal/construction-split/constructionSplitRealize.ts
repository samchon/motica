import { prepareConstructionWarnings } from "../solid-construction/prepareConstructionWarnings";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionSplit,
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

import type { AutoMovieEngineConstructionSplitSeam } from "../../geometry/AutoMovieEngineConstructionSplitSeam";
import { AutoMovieEngineLoftChain } from "../../geometry/AutoMovieEngineLoftChain";
import { AutoMovieEngineLoftFrame } from "../../geometry/AutoMovieEngineLoftFrame";
import { AutoMovieEngineSolidBody } from "../../geometry/AutoMovieEngineSolidBody";
import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { CONSTRUCTION_VIEWS_SCALE } from "../solid-construction/CONSTRUCTION_VIEWS_SCALE";
import type { IConstructionSplitBoundary } from "../solid-construction/IConstructionSplitBoundary";
import { createConstructionSplitBoundary } from "../solid-construction/createConstructionSplitBoundary";
import { prepareSplitForkSkin } from "../solid-construction/prepareSplitForkSkin";
import { readSplitBandCycle } from "../solid-construction/readSplitBandCycle";
import { readSplitParentCycle } from "../solid-construction/readSplitParentCycle";
import { restoreConstructionState } from "../solid-construction/restoreConstructionState";
import { roundSplitBandForks } from "../solid-construction/roundSplitBandForks";
import { snapConstructionState } from "../solid-construction/snapConstructionState";
import type { IConstructionSplitRealizeChildrenItem } from "./IConstructionSplitRealizeChildrenItem";
import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import type { IConstructionSplitRealizeRail } from "./IConstructionSplitRealizeRail";
import type { IConstructionSplitRealizeSeam } from "./IConstructionSplitRealizeSeam";
import { bandRailCycle } from "./bandRailCycle";
import { basisConstructionSplitCompose } from "./basisConstructionSplitCompose";
import { carriedConstructionSplitEdge } from "./carriedConstructionSplitEdge";
import { constructionSplitRealizeAdmit } from "./constructionSplitRealizeAdmit";
import { constructionSplitRealizeChordLoop } from "./constructionSplitRealizeChordLoop";
import { constructionSplitRealizeCompose } from "./constructionSplitRealizeCompose";
import { constructionSplitRealizeFan } from "./constructionSplitRealizeFan";
import { constructionSplitRealizeRailJet } from "./constructionSplitRealizeRailJet";
import { constructionSplitRealizeRailOf } from "./constructionSplitRealizeRailOf";
import { createConstructionSplitBand } from "./createConstructionSplitBand";
import { createConstructionSplitSeam } from "./createConstructionSplitSeam";
import { profileKnotFromValley } from "./profileKnotFromValley";
import { prepareSplitRailVertices, type ISplitRailVertices } from "./prepareSplitRailVertices";
import { publishChildRail } from "./publishChildRail";
import { straightConstructionSplitSeam } from "./straightConstructionSplitSeam";

export function constructionSplitRealize(
  node: IAutoMovieConstructionSplit,
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  walk: (node: IAutoMovieConstructionNode) => void,
  report: (node: string, contract: string, detail: string, findings?: readonly IAutoMovieGeometryError[]) => void,
): void {
  if ((node.outer ?? []).length > 0)
    return constructionSplitRealizeFan(node, body, state, walk, report);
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

  /*
   * Keep the diagnostic while discarding every post-checkpoint effect.
   */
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
    const m: number = n / 2;
    const turn: number = 2 * Math.PI;
    function clock(k: number): number {
      return (turn * k) / n;
    }
    const hostFace: IAutoMovieSolidBody.IFace = body.faces[hostIndex]!;
    const nativeHost: IAutoMovieSolidSurface = hostFace.surface;
    const hostInto: 1 | -1 = node.hostEnd === "bottom" ? -1 : 1;

    // The end section's normal out of the host: the stations advance along
    // `v x u` of a section's frame (`AutoMovieEngineLoftFrame`), so the outward
    // normal at the last station is `v x u` and at the first its negative.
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

    // A composed end: the children are lofted first, and the forks, the seam plane's bisector and both rails follow from their skins.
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

    // The curved seam, built once from the host so both bands read one curve.
    const [a, b]: [number, number] = derived?.seams[0] ?? [
      node.seam.startPhaseRad,
      node.seam.endPhaseRad,
    ];
    const heading: AutoMovieVector3Tuple | undefined =
      node.profile?.heading ?? derived?.headings[0];
    const matchForks: boolean =
      node.profile !== undefined &&
      node.compose === undefined &&
      node.hostCut !== undefined &&
      !("plane" in node.hostCut);
    let seam: IConstructionSplitRealizeSeam | undefined;
    if (node.profile !== undefined || derived !== undefined) {
      const S: number = CONSTRUCTION_VIEWS_SCALE;
      const made: ReturnType<
        typeof AutoMovieEngineConstructionSplitSeam.create
      > = createConstructionSplitSeam(
        {
          host,
          station: hostStation,
          into: hostInto,
          seam: { startPhaseRad: a, endPhaseRad: b },
          normal,
          // A composed end's seam is its children's valley (`IAutoMovieConstructionSplitCompose.IDerived.valleys`), already in mm.
          knots:
            derived !== undefined
              ? derived.valleys[0]!.map(profileKnotFromValley)
              : (node.profile?.knots ?? []).map(
                  ({
                    alongM,
                    depthM,
                  }: IAutoMovieConstructionSplit.IProfileKnot): IAutoMovieConstructionSplitSeam.IProfileKnotMm => ({
                    alongMm: alongM * S,
                    depthMm: depthM * S,
                  }),
                ),
          ...(heading === undefined ? {} : { heading }),
        },
        matchForks,
      );
      observe(made);
      if (!made.success) return fail(made, "seam: ");
      seam = { curve: made.value, corner: node.profile?.corner ?? 0 };
    }
    let exactSeam: IAutoMovieConstructionSplitSeam.ISeam | undefined =
      seam?.curve;
    if (cut !== undefined && exactSeam === undefined) {
      const straight: IAutoMovieResult<IAutoMovieConstructionSplitSeam.ISeam, IAutoMovieGeometryError, null> =
        straightConstructionSplitSeam({
          host,
          station: hostStation,
          seam: { startPhaseRad: a, endPhaseRad: b },
          normal,
        });
      observe(straight);
      if (!straight.success) return fail(straight, "seam: ");
      exactSeam = straight.value;
    }

    const fork: ReturnType<typeof prepareSplitForkSkin> | undefined =
      matchForks && exactSeam !== undefined
        ? prepareSplitForkSkin(
            host,
            hostStation,
            hostInto === 1 ? -1 : 1,
            [a, b],
            exactSeam,
          )
        : undefined;
    observe(fork);
    if (fork?.success === false) return fail(fork, "host cut: ");
    const forkSkin: NonNullable<typeof fork>["value"] | undefined = fork?.value;

    // The children, once the host's end and seam are admitted (a refused
    // seam lofts neither child).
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

    // Each child's face and rail, then its band.
    const children: IConstructionSplitRealizeChildrenItem[] = [];
    for (let i: number = 0; i < 2; ++i) {
      const child: IAutoMovieConstructionSplit.IChild = node.children[i]!;
      const { index, surface, into, kind }: IConstructionSplitRealizeFace = admitted[i]!;
      const read: ReturnType<typeof constructionSplitRealizeRailOf> = constructionSplitRealizeRailOf(
        child,
        admitted[i]!,
        derived?.cuts[i],
        hostBasis,
        n,
      );
      observe(read);
      if (!read.success) return fail(read);
      const rail: IConstructionSplitRealizeRail = read.value;
      const bandResult: ReturnType<typeof createConstructionSplitBand> = createConstructionSplitBand({
        name: child.band,
        host: { surface: host, station: hostStation, into: hostInto },
        arc: i === 0 ? [a, b] : [b, a + turn],
        normal,
        child: {
          surface,
          station: rail.station,
          into,
          ...(rail.cut === undefined ? {} : { along: rail.at }),
        },
        count: n,
        crease: child.crease,
        ...(child.correspondence === undefined
          ? {}
          : { correspondence: child.correspondence }),
        ...(seam === undefined ? {} : { seam }),
      });
      observe(bandResult);
      if (!bandResult.success)
        return fail(bandResult, `band ${child.band}: `);
      const band: typeof bandResult.value = bandResult.value;
      // A composed end's band reads its loop from its owners between columns too: the host's ring on the arc, the shared seam on the chord.
      const exact: ReturnType<typeof constructionSplitRealizeChordLoop> | undefined =
        (derived !== undefined || cut !== undefined) && exactSeam !== undefined
          ? constructionSplitRealizeChordLoop(
              host,
              hostStation,
              i === 0 ? [a, b] : [b, a + turn],
              exactSeam,
            )
          : undefined;
      observe(exact);
      if (exact?.success === false) return fail(exact, `band ${child.band}: `);
      const exactLoop: NonNullable<typeof exact>["value"] | undefined = exact?.value;
      const edgeResult: ReturnType<typeof carriedConstructionSplitEdge> | undefined = rail.cut === undefined && cut === undefined
        ? undefined
        : carriedConstructionSplitEdge(
            band.surface,
            band.length,
            surface,
            constructionSplitRealizeRailJet(rail),
            band.childPhases,
            exactLoop?.at,
          );
      // Without a rail or host cut there is no exact edge to refuse.
      observe(edgeResult);
      if (edgeResult !== undefined && !edgeResult.success)
        return fail(edgeResult, `band ${child.band}: `);
      const edge: IAutoMovieConstructionBandEdge | undefined =
        edgeResult === undefined ? undefined : edgeResult.value;
      const rounded: IAutoMovieSolidSurface =
        edge !== undefined && exactLoop !== undefined
          ? roundSplitBandForks(edge.surface, band.length, exactLoop.forks)
          : (edge?.surface ?? band.surface);
      children.push({
        index,
        surface,
        rail,
        kind,
        band,
        face: forkSkin?.carry(rounded, band.length, i === 1) ?? rounded,
        edge,
      });
    }

    // Shared vertices: each arc's ring points before its end corner, the
    // chord's inner points on band 0, each child's rail points.
    const mesh: IAutoMovieSolidMesh.IMesh = body.mesh;
    const hostOwner: number = AutoMovieEngineSolidMeshWrite.owner(
      mesh,
      nativeHost,
    );
    const ring: number[][] = [];
    const hostChart: IAutoMovieSolidCycle.ICycle["chart"][] = [];
    for (const child of children) {
      const vertices: number[] = [];
      const chart: IAutoMovieSolidCycle.ICycle["chart"] = [];
      for (const [index, phase] of child.band.hostPhases.entries()) {
        const station: ReturnType<typeof hostAt> = hostAt(phase);
        observe(station);
        if (!station.success) return fail(station, "host cut: ");
        chart.push([station.value, phase]);
        if (index === m) break;
        const point: ReturnType<typeof nativeHost.jet> = nativeHost.jet(station.value, phase);
        observe(point);
        if (!point.success) return fail(point, "host skin: ");
        vertices.push(AutoMovieEngineSolidMeshWrite.vertex(mesh, point.value.p, hostOwner, station.value, phase));
      }
      ring.push(vertices);
      hostChart.push(chart);
    }
    const zero: (typeof children)[number] = children[0]!;
    const chordFace: IAutoMovieSolidSurface =
      cut === undefined ? zero.band.surface : zero.face;
    const zeroOwner: number = AutoMovieEngineSolidMeshWrite.owner(
      mesh,
      chordFace,
    );
    const chord: Map<number, number> = new Map();
    for (let k: number = m + 1; k < n; ++k) {
      const phase: number = clock(k);
      const point: ReturnType<typeof chordFace.jet> = chordFace.jet(0, phase);
      observe(point);
      if (!point.success) return fail(point, "split chord: ");
      chord.set(k, AutoMovieEngineSolidMeshWrite.vertex(mesh, point.value.p, zeroOwner, 0, phase));
    }

    // Each band's loop: its arc (its end corner is the other arc's start),
    // then the chord (band 1 reads band 0's chord point `3 n/2 - k`).
    const loops: number[][] = children.map(
      (_: (typeof children)[number], i: number): number[] =>
        Array.from({ length: n }, (__: unknown, k: number): number =>
          k < m
            ? ring[i]![k]!
            : k === m
              ? ring[1 - i]![0]!
              : chord.get(i === 0 ? k : 3 * m - k)!,
        ),
    );
    const rails: ISplitRailVertices[] = [];
    for (const child of children) {
      const rail: ReturnType<typeof prepareSplitRailVertices> = prepareSplitRailVertices(mesh, child, child.surface, turn);
      observe(rail);
      if (!rail.success) return fail(rail, "child rail: ");
      rails.push(rail.value);
    }

    // The band faces.
    const faces: number[] = children.map(
      (c: (typeof children)[number]): number =>
        body.faces.push({
          surface: c.face,
          stations: Array.from(
            { length: node.rows + 1 },
            (_: unknown, i: number): number =>
              cut !== undefined && i === node.rows
                ? c.band.length
                : (c.band.length * i) / node.rows,
          ),
          phases: Array.from({ length: n }, (_: unknown, k: number): number =>
            clock(k),
          ),
          cycles: [],
        }) - 1,
    );

    // The host's end cycle: arc 0 then arc 1, increasing host phase.
    const hostVertices: number[] = [...ring[0]!, ...ring[1]!];
    const parentCycle: IAutoMovieSolidCycle.ICycle = {
      kind: hostKind,
      vertices: hostVertices,
      chart: [...hostChart[0]!.slice(0, m), ...hostChart[1]!.slice(0, m)],
      neighbours: hostVertices.map(
        (_: number, h: number): IAutoMovieSolidCycle.INeighbour => {
          const i: number = h < m ? 0 : 1;
          const k: number = h - i * m;
          return {
            face: faces[i]!,
            from: [0, clock(k)],
            to: [0, clock(k + 1)],
          };
        },
      ),
    };
    hostFace.cycles.push(
      cut === undefined ? parentCycle : readSplitParentCycle(parentCycle, cut),
    );

    children.forEach((c: (typeof children)[number], i: number): void => {
      const other: number = 1 - i;
      const loop: number[] = loops[i]!;
      const start: IAutoMovieSolidCycle.ICycle = {
        kind: "start",
        vertices: loop,
        chart: loop.map((_: number, k: number): [number, number] => [
          0,
          clock(k),
        ]),
        neighbours: loop.map(
          (_: number, k: number): IAutoMovieSolidCycle.INeighbour => {
            if (k < m)
              return {
                face: hostIndex,
                from: [...hostChart[i]![k]!],
                to: [...hostChart[i]![k + 1]!],
              };
            // On the chord: the other band's same point, `3 n/2 - k`, and its next one back.
            const across: number = clock(3 * m - k);
            return {
              face: faces[other]!,
              from: [0, across],
              to: [0, across - turn / n],
            };
          },
        ),
      };
      body.faces[faces[i]!]!.cycles.push(
        cut === undefined ? start : readSplitBandCycle(start, hostIndex, cut),
        bandRailCycle(c, rails[i]!, n, clock),
      );

      const chain: IAutoMovieLoftChain =
        c.face === c.band.surface
          ? c.band.chain
          : {
              ...c.band.chain,
              solid: { surface: c.face, stations: body.faces[faces[i]!]!.stations },
            };
      publishChildRail(
        body,
        state,
        node.children[i]!.band,
        faces[i]!,
        { ...c, band: { ...c.band, chain } },
        rails[i]!,
        n,
        clock,
        turn,
      );
    });
  } catch (error: unknown) {
    restoreConstructionState(body, state, snapshot);
    throw error;
  }
}
