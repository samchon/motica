import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieConstructionBridgeRealize,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionState,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineLoftChain } from "../../geometry/AutoMovieEngineLoftChain";
import { AutoMovieEngineSolidBody } from "../../geometry/AutoMovieEngineSolidBody";
import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { fanConstructionSplitBand } from "../construction-split/fanConstructionSplitBand";
import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";
import { restoreConstructionState } from "./restoreConstructionState";
import { snapConstructionState } from "./snapConstructionState";

export function constructionBridgeRealize(
  node: IAutoMovieConstructionBridgeRealize.INode,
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
  if (AutoMovieEngineLoftChain.closed(hostChain, node.hostEnd))
    return report(
      node.name,
      "shared end",
      `the host face's ${node.hostEnd} end closes in a pole`,
    );
  if (AutoMovieEngineSolidBody.ended(body, hostIndex, hostKind))
    return report(
      node.name,
      "shared end",
      `the host face's ${node.hostEnd} end is already cut away or shared`,
    );
  const snapshot: IAutoMovieConstructionState.ISnapshot =
    snapConstructionState(body, state);
  function fail(detail: string, findings?: readonly IAutoMovieGeometryError[]): void {
    report(node.name, "band", detail, findings);
    restoreConstructionState(body, state, snapshot);
  }
  try {
    walk(node.part);
    const partIndex: number | undefined = state.faces.get(node.partFace);
    const partChain: IAutoMovieLoftChain | undefined = state.chains.get(
      node.partFace,
    );
    if (
      partIndex === undefined ||
      partIndex < snapshot.faces ||
      partChain === undefined
    )
      return fail(`the part face ${node.partFace} was not realized`);
    const partKind: "start" | "end" =
      node.partEnd === "bottom" ? "start" : "end";
    if (AutoMovieEngineSolidBody.ended(body, partIndex, partKind))
      return fail(
        `the part face ${node.partFace}'s ${node.partEnd} side is already cut away`,
      );
    const n: number = node.band.count;
    const turn: number = 2 * Math.PI;
    function clock(k: number): number {
      return (turn * k) / n;
    }
    const host: IAutoMovieSolidSurface = body.faces[hostIndex]!.surface;
    const hostStation: number = AutoMovieEngineLoftChain.station(
      hostChain,
      node.hostEnd,
    );
    const hostInto: 1 | -1 = node.hostEnd === "bottom" ? -1 : 1;
    const part: IAutoMovieSolidSurface = body.faces[partIndex]!.surface;
    const into: 1 | -1 = node.partEnd === "bottom" ? 1 : -1;
    const rail: number =
      AutoMovieEngineLoftChain.station(partChain, node.partEnd) +
      into * node.band.rail * CONSTRUCTION_VIEWS_SCALE;
    const [first, last]: [number, number] = part.domain ?? [
      partChain.layers[0]!.y,
      partChain.layers[partChain.layers.length - 1]!.y,
    ];
    if (rail <= first || rail >= last)
      return fail(
        `the part face ${node.partFace}'s rail at station ${rail} mm lies outside its domain [${first}, ${last}] mm`,
      );

    // One stretch round the whole ring, from the host's phase 0, and no seam: the split's band with its corner turn idle.
    const bandResult = fanConstructionSplitBand(
      {
        name: node.name,
        host: { surface: host, station: hostStation, into: hostInto },
        child: { surface: part, station: rail, into },
        stretches: [{ kind: "arc", from: 0, to: turn, columns: n }],
        corner: 0,
        correspondence: node.band.correspondence ?? "length",
      },
      n,
    );
    if (!bandResult.success) return fail(readGeometryFailureReason(bandResult), bandResult.errors);
    const band: IAutoMovieConstructionSplitBand.IFan = bandResult.value;
    // The one arc covers every column, so every column reads its host phase.
    const phases: number[] = band.phases.map((phi: number | null): number => {
      if (phi === null)
        throw new Error("A bridge band's single arc reads every host phase");
      return phi;
    });

    // The shared vertices: the host's end ring at the band's columns and the part's rail at their matched phases.
    const mesh: IAutoMovieSolidMesh.IMesh = body.mesh;
    const hostOwner: number = AutoMovieEngineSolidMeshWrite.owner(mesh, host);
    const ring: number[] = [];
    for (const phi of phases) {
      const sampled = host.jet(hostStation, phi);
      if (!sampled.success) return fail(readGeometryFailureReason(sampled), sampled.errors);
      ring.push(
        AutoMovieEngineSolidMeshWrite.vertex(
          mesh,
          sampled.value.p,
          hostOwner,
          hostStation,
          phi,
        ),
      );
    }
    const partOwner: number = AutoMovieEngineSolidMeshWrite.owner(mesh, part);
    const rails: number[] = [];
    for (const psi of band.childPhases) {
      const sampled = part.jet(rail, psi);
      if (!sampled.success) return fail(readGeometryFailureReason(sampled), sampled.errors);
      rails.push(
        AutoMovieEngineSolidMeshWrite.vertex(
          mesh,
          sampled.value.p,
          partOwner,
          rail,
          psi,
        ),
      );
    }
    function next(phases: readonly number[], k: number): number {
      return k + 1 < n
        ? phases[k + 1]!
        : phases[0]! + Math.sign(phases[n - 1]! - phases[0]!) * turn;
    }

    // The band's face: rows evenly over its span, the last one its length exactly.
    const rows: number = node.band.rows;
    const face: number =
      body.faces.push({
        surface: band.surface,
        stations: Array.from(
          { length: rows + 1 },
          (_: unknown, k: number): number =>
            k === rows ? band.length : (band.length * k) / rows,
        ),
        phases: Array.from({ length: n }, (_: unknown, k: number): number =>
          clock(k),
        ),
        cycles: [],
      }) - 1;
    body.faces[hostIndex]!.cycles.push({
      kind: hostKind,
      vertices: ring.slice(),
      chart: phases.map((phi: number): [number, number] => [hostStation, phi]),
      neighbours: ring.map(
        (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
          face,
          from: [0, clock(k)],
          to: [0, clock(k + 1)],
        }),
      ),
    });
    body.faces[face]!.cycles.push(
      {
        kind: "start",
        vertices: ring.slice(),
        chart: ring.map((_: number, k: number): [number, number] => [
          0,
          clock(k),
        ]),
        neighbours: ring.map(
          (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
            face: hostIndex,
            from: [hostStation, phases[k]!],
            to: [hostStation, next(phases, k)],
          }),
        ),
      },
      {
        kind: "end",
        vertices: rails.slice(),
        chart: rails.map((_: number, k: number): [number, number] => [
          band.length,
          clock(k),
        ]),
        neighbours: rails.map(
          (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
            face: partIndex,
            from: [rail, band.childPhases[k]!],
            to: [rail, next(band.childPhases, k)],
          }),
        ),
      },
    );

    // The part's rail cycle in increasing part phase.
    const rising: boolean = band.childPhases[n - 1]! > band.childPhases[0]!;
    const order: number[] = Array.from(
      { length: n },
      (_: unknown, j: number): number => (rising ? j : n - 1 - j),
    );
    body.faces[partIndex]!.cycles.push({
      kind: partKind,
      vertices: order.map((k: number): number => rails[k]!),
      chart: order.map((k: number): [number, number] => [
        rail,
        band.childPhases[k]!,
      ]),
      neighbours: order.map(
        (k: number, j: number): IAutoMovieSolidCycle.INeighbour => {
          const following: number = order[(j + 1) % n]!;
          const wraps: boolean = j + 1 === n;
          return {
            face,
            from: [band.length, clock(k)],
            to: [
              band.length,
              clock(following) + (wraps ? (rising ? turn : -turn) : 0),
            ],
          };
        },
      ),
    });
    state.faces.set(node.name, face);
    state.chains.set(node.name, band.chain);
    state.chainList.push(band.chain);
    state.chainSurfaces.push(band.surface);
  } catch (error: unknown) {
    restoreConstructionState(body, state, snapshot);
    throw error;
  }
}
