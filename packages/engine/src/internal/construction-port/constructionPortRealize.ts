import { prepareConstructionWarnings } from "../solid-construction/prepareConstructionWarnings";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieBlendCrossJet,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionBandProfile,
  IAutoMovieConstructionBandProfile64,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionPort,
  IAutoMovieConstructionPortCurve,
  IAutoMovieConstructionPortField,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionState,
  IAutoMovieLoftChain,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { AutoMovieEngineConstructionPortBand } from "../../geometry/AutoMovieEngineConstructionPortBand";
import type { AutoMovieEngineConstructionPortCurve } from "../../geometry/AutoMovieEngineConstructionPortCurve";
import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidRibbonFromJet } from "../solid-join/solidRibbonOf";
import { profiledConstructionSplitBand } from "../construction-split/profiledConstructionSplitBand";
import { stripConstructionSplitBand } from "../construction-split/stripConstructionSplitBand";
import { CONSTRUCTION_VIEWS_SCALE } from "../solid-construction/CONSTRUCTION_VIEWS_SCALE";
import { restoreConstructionState } from "../solid-construction/restoreConstructionState";
import { snapConstructionState } from "../solid-construction/snapConstructionState";
import { carriedConstructionPortBand } from "./carriedConstructionPortBand";
import { constantConstructionPortField } from "./constantConstructionPortField";
import { createConstructionPortBand } from "./createConstructionPortBand";
import { curveConstructionPortCurve } from "./curveConstructionPortCurve";
import { periodicConstructionPortField } from "./periodicConstructionPortField";

export function constructionPortRealize(
  node: IAutoMovieConstructionPort,
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  walk: (node: IAutoMovieConstructionNode) => void,
  report: (node: string, contract: string, detail: string, findings?: readonly IAutoMovieGeometryError[]) => void,
  prepared?: IAutoMovieConstructionState.ISnapshot,
): void {
  if (prepared === undefined) walk(node.host);
  const hostIndex: number | undefined = state.faces.get(node.hostFace);
  if (hostIndex === undefined || !state.chains.has(node.hostFace))
    return report(
      node.name,
      "host face",
      `the host face ${node.hostFace} was not realized`,
    );
  const snapshot: IAutoMovieConstructionState.ISnapshot =
    prepared ?? snapConstructionState(body, state);

  /*
   * Keep the diagnostic while discarding every post-checkpoint effect.
   */
  const observe: ReturnType<typeof prepareConstructionWarnings> =
    prepareConstructionWarnings(node.name, "port", report);
  function fail(
    detail: string | IAutoMovieResult.IFailure<unknown, IAutoMovieGeometryError>,
    prefix: string = "",
  ): void {
    if (typeof detail === "string") report(node.name, "port", detail);
    else for (const error of detail.errors)
      report(node.name, "port", prefix + error.reason, [error]);
    restoreConstructionState(body, state, snapshot);
  }
  try {
    if (prepared === undefined) walk(node.part);
    const index: number | undefined = state.faces.get(node.partFace);
    const chain: IAutoMovieLoftChain | undefined = state.chains.get(
      node.partFace,
    );
    if (index === undefined || index < snapshot.faces || chain === undefined)
      return fail(`the part face ${node.partFace} was not realized`);
    const kind: "start" | "end" = node.partEnd === "bottom" ? "start" : "end";
    if (
      body.faces[index]!.cycles.some(
        (c: IAutoMovieSolidCycle.ICycle): boolean => c.kind === kind,
      )
    )
      return fail(
        `the part face ${node.partFace}'s ${node.partEnd} side is already cut away`,
      );
    const part: IAutoMovieSolidSurface = body.faces[index]!.surface;
    const into: 1 | -1 = node.partEnd === "bottom" ? 1 : -1;
    const end: number =
      chain.layers[node.partEnd === "bottom" ? 0 : chain.layers.length - 1]!.y;
    const rail: number = end + into * node.rail * CONSTRUCTION_VIEWS_SCALE;

    // The rail's station at each part phase: one station, or the periodic cubic through the declared distances. The part's rail cycle,
    // the column strip and the exact band all read this one field.
    const railField: IAutoMovieConstructionPortField.IField =
      node.rails === undefined
        ? constantConstructionPortField(rail)
        : periodicConstructionPortField(
            node.rails.map(
              (x: number): number => end + into * x * CONSTRUCTION_VIEWS_SCALE,
            ),
          );
    const profile: ((psi: number) => number) | undefined =
      node.rails === undefined
        ? undefined
        : (psi: number): number => railField.at(psi)[0];
    function railAt(psi: number): number {
      return profile === undefined ? rail : profile(psi);
    }
    const [first, last]: [number, number] = part.domain ?? [
      chain.layers[0]!.y,
      chain.layers[chain.layers.length - 1]!.y,
    ];
    const reach: number[] =
      node.rails === undefined
        ? [rail]
        : Array.from(
            { length: 8 * node.rails.length },
            (_: unknown, j: number): number =>
              railAt((2 * Math.PI * j) / (8 * node.rails!.length)),
          );
    if (!reach.every((s: number): boolean => s > first && s < last))
      return fail(
        `the part face ${node.partFace}'s rail at stations ${Math.min(...reach)} to ${Math.max(...reach)} mm leaves its domain [${first}, ${last}] mm`,
      );

    // The port curve on the host's chart (station mm, phase rad) and its
    // chart direction toward the curve's centre, per unit of transverse.
    const host: IAutoMovieSolidSurface = body.faces[hostIndex]!.surface;
    const n: number = node.count;
    const turn: number = 2 * Math.PI;
    function clock(k: number): number {
      return (turn * k) / n;
    }
    // The port curve, the one owner of the host's seam: its columns are its samples, the host's hole reads it between them, and the
    // exact band's start edge is the host on it (`AutoMovieEngineConstructionPortCurve.curve`).
    const curveResult: ReturnType<
      typeof AutoMovieEngineConstructionPortCurve.curve
    > = curveConstructionPortCurve(node.loop, n, host.period);
    observe(curveResult);
    if (!curveResult.success) return fail(curveResult);
    const portCurve: IAutoMovieConstructionPortCurve.ICurve = curveResult.value;
    const { addresses: chart, inward }: IAutoMovieConstructionPortCurve.ICurve =
      portCurve;
    const jets: IAutoMovieSolidSurface.IJet[] = [];
    for (const [u, v] of chart) {
      const sampled: ReturnType<typeof host.jet> = host.jet(u, v);
      observe(sampled);
      if (!sampled.success) return fail(sampled);
      jets.push(sampled.value);
    }
    const loop: AutoMovieVector3Tuple[] = jets.map(
      (j: IAutoMovieSolidSurface.IJet): AutoMovieVector3Tuple => [
        j.p[0],
        j.p[1],
        j.p[2],
      ],
    );
    function near(
      k: number,
      L: number,
    ): IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> {
      const j: IAutoMovieSolidSurface.IJet = jets[k]!;
      const [du, dv]: [number, number] = inward[k]!;
      const speed: number = AutoMovieEngineSolidVector.norm(
        AutoMovieEngineSolidVector.combine([
          [du, j.u],
          [dv, j.v],
        ]),
      );
      if (speed <= 0)
        return refuseGeometry("construction", `column ${k}: the host's chart direction into the port has no speed`);
      return {
        success: true,
        value: solidRibbonFromJet(
          j,
          du,
          dv,
          L / speed,
        ),
      };
    }
    const outward: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.scale(
        AutoMovieEngineSolidVector.cross(jets[0]!.u, jets[0]!.v),
        host.orientation,
      ),
    );
    if (outward === null)
      return fail(
        "the host's tangent plane at the port's clock origin is degenerate",
      );
    const bandResult: ReturnType<typeof stripConstructionSplitBand> = stripConstructionSplitBand(
      node.band,
      loop,
      near,
      outward,
      {
        surface: part,
        station: rail,
        into,
        ...(profile === undefined
          ? {}
          : { along: (psi: number) => ({ success: true as const, value: profile(psi) }) }),
      },
      undefined,
      node.correspondence ?? "angle",
      node.ribbons ?? "common",
    );
    observe(bandResult);
    if (!bandResult.success)
      return fail(bandResult, `band ${node.band}: `);
    const band: typeof bandResult.value = bandResult.value;

    // The band's face: the exact band on both seams (`AutoMovieEngineConstructionPortBand`), the column strip's own values joined round the
    // loop.
    const built: ReturnType<typeof AutoMovieEngineConstructionPortBand.create> =
      createConstructionPortBand({
        name: node.band,
        host,
        curve: portCurve,
        child: { surface: part, rail: railField, into },
        childPhases: band.childPhases,
        field: band.field,
        length: band.length,
        orientation: band.surface.orientation,
      });
    observe(built);
    if (!built.success) return fail(built, `band ${node.band}: `);
    const exact: IAutoMovieConstructionBandEdge = built.value;

    // A profiled band: the exact band carried in by the profiles' displacement, the profiled column strip less the plain one, its
    // cross sections laid along the exact band's normal. The seams and their readers stay the exact band's.
    const shapedResult: ReturnType<typeof profiledConstructionSplitBand> | null =
      (node.profiles ?? []).length === 0
        ? null
        : profiledConstructionSplitBand(
            band,
            (node.profiles ?? []).map(
              (
                p: IAutoMovieConstructionBandProfile,
              ): IAutoMovieConstructionBandProfile64 => ({
                ...p,
                knots: p.knots.map(
                  ([t, depth]: [number, number]): [number, number] => [
                    t,
                    depth * CONSTRUCTION_VIEWS_SCALE,
                  ],
                ),
              }),
            ),
            exact.surface,
          );
    // A band without profiles has no profiled result to refuse.
    observe(shapedResult);
    if (shapedResult !== null && !shapedResult.success)
      return fail(shapedResult, `band ${node.band}: `);
    const shaped: IAutoMovieConstructionSplitBand.IProfiled | null =
      shapedResult === null ? null : shapedResult.value;
    const surface: IAutoMovieSolidSurface =
      shaped === null
        ? exact.surface
        : carriedConstructionPortBand(
            exact.surface,
            shaped.surface,
            band.surface,
          );
    const stations: number[] = Array.from(
      { length: node.rows + 1 },
      (_: unknown, i: number): number => (band.length * i) / node.rows,
    );
    const published: IAutoMovieLoftChain = {
      ...(shaped === null ? band.chain : shaped.chain),
      solid: { surface, stations },
    };

    // Shared vertices: the port curve on the host, the rail on the part.
    const mesh: IAutoMovieSolidMesh.IMesh = body.mesh;
    const hostOwner: number = AutoMovieEngineSolidMeshWrite.owner(mesh, host);
    const hole: number[] = chart.map((c: [number, number], k: number): number =>
      AutoMovieEngineSolidMeshWrite.vertex(
        mesh,
        loop[k]!,
        hostOwner,
        c[0],
        c[1],
      ),
    );
    const partOwner: number = AutoMovieEngineSolidMeshWrite.owner(mesh, part);
    const ring: number[] = [];
    for (const psi of band.childPhases) {
      const station: number = railAt(psi);
      const sampled: ReturnType<typeof part.jet> = part.jet(station, psi);
      observe(sampled);
      if (!sampled.success) return fail(sampled);
      ring.push(
        AutoMovieEngineSolidMeshWrite.vertex(
          mesh,
          sampled.value.p,
          partOwner,
          station,
          psi,
        ),
      );
    }
    const face: number =
      body.faces.push({
        surface,
        stations,
        phases: Array.from({ length: n }, (_: unknown, k: number): number =>
          clock(k),
        ),
        cycles: [],
      }) - 1;

    // The host's hole along the port curve: it keeps the outside of the curve itself between its vertices, and maps a point inside to
    // the band's start edge at the clock of its radial foot, where the band stands on the host's same point.
    body.faces[hostIndex]!.cycles.push({
      kind: "hole",
      vertices: hole,
      chart: chart.map((c: [number, number]): [number, number] => [c[0], c[1]]),
      neighbours: hole.map(
        (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
          face,
          from: [0, clock(k)],
          to: [0, clock(k + 1)],
        }),
      ),
      exact: {
        count: n,
        kept: (u, v) => ({ success: true, value: !portCurve.inside(u, v) }),
        across: (u, v) => ({
          success: true,
          value: { u: 0, v: portCurve.clock(u, v) },
        }),
      },
    });

    // The band's two station-end cycles.
    const sign: number = Math.sign(
      band.childPhases[n - 1]! - band.childPhases[0]!,
    );
    body.faces[face]!.cycles.push(
      {
        kind: "start",
        vertices: hole.slice(),
        chart: hole.map((_: number, k: number): [number, number] => [
          0,
          clock(k),
        ]),
        neighbours: hole.map(
          (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
            face: hostIndex,
            from: chart[k]!,
            to: chart[(k + 1) % n]!,
          }),
        ),
        // Its station-0 line is already exact; a point before it maps to the host on the port curve at its own clock.
        exact: {
          count: n,
          across: (_, v) => {
            const [u, phase]: ReturnType<typeof portCurve.at>["point"] = portCurve.at(v).point;
            return { success: true, value: { u, v: phase } };
          },
        },
      },
      {
        kind: "end",
        vertices: ring.slice(),
        chart: ring.map((_: number, k: number): [number, number] => [
          band.length,
          clock(k),
        ]),
        neighbours: ring.map(
          (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
            face: index,
            from: [railAt(band.childPhases[k]!), band.childPhases[k]!],
            to: [
              railAt(band.childPhases[(k + 1) % n]!),
              k + 1 < n
                ? band.childPhases[k + 1]!
                : band.childPhases[0]! + sign * turn,
            ],
          }),
        ),
        // Its station-L line is already exact; a point past it maps to the part's rail at the band's correspondence of its clock.
        exact: {
          count: n,
          across: (_, v) => exact.rail(v),
        },
      },
    );

    // The part's rail cycle in increasing part phase.
    const rising: boolean = sign > 0;
    const order: number[] = Array.from(
      { length: n },
      (_: unknown, j: number): number => (rising ? j : n - 1 - j),
    );
    body.faces[index]!.cycles.push({
      kind,
      vertices: order.map((k: number): number => ring[k]!),
      chart: order.map((k: number): [number, number] => [
        railAt(band.childPhases[k]!),
        band.childPhases[k]!,
      ]),
      // A curved rail is the exact curve the band ends on between its columns (each column ends on it, `AutoMovieEngineConstructionSplitBand.strip`,
      // and the band's chain runs between them), so the part keeps the stations past that curve, not past the chords through the columns:
      // on f1's arm under its armpit band those chords stood up to 0.032 mm past the band's end mid-column, a strip of the arm that belonged
      // to neither face, and the slit cutter's host rail crossed the seam through it. A straight rail's chords are the rail itself.
      ...(profile === undefined
        ? {}
        : {
            along: (v: number) => ({ success: true as const, value: railAt(v) }),
          }),
      // A point past the rail maps to the band's end edge at the clock whose rail point stands at its phase.
      exact: {
        count: n,
        across: (_, v) => ({
          success: true,
          value: { u: band.length, v: exact.clock(v) },
        }),
      },
      neighbours: order.map(
        (k: number, j: number): IAutoMovieSolidCycle.INeighbour => {
          const next: number = order[(j + 1) % n]!;
          return {
            face,
            from: [band.length, clock(k)],
            to: [
              band.length,
              clock(next) + (j + 1 === n ? (rising ? turn : -turn) : 0),
            ],
          };
        },
      ),
    });
    if (node.recess === true)
      for (const cavity of body.faces.slice(snapshot.faces, face))
        cavity.inverted = cavity.inverted !== true;
    state.faces.set(node.band, face);
    state.chains.set(node.band, published);
    state.chainList.push(published);
    state.chainSurfaces.push(surface);
  } catch (error: unknown) {
    restoreConstructionState(body, state, snapshot);
    throw error;
  }
}
