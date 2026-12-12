import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstruction,
  IAutoMovieConstructionChartPoint,
  IAutoMovieConstructionContinuation,
  IAutoMovieConstructionJoin,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionRealization,
  IAutoMovieConstructionSharedLoop,
  IAutoMovieConstructionSource,
  IAutoMovieConstructionState,
  IAutoMovieConstructionTrim,
  IAutoMovieConstructionView,
  IAutoMovieConstructionWidths,
  IAutoMovieLoftChain,
  IAutoMovieLoftContract,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidJoin,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTrim,
  IAutoMovieViewLoft,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftStations } from "../../geometry/AutoMovieEngineLoftStations";
import { AutoMovieEngineSolidBody } from "../../geometry/AutoMovieEngineSolidBody";
import { AutoMovieEngineSolidBodyMerge } from "../../geometry/AutoMovieEngineSolidBodyMerge";
import { solidChainSurface } from "../solid-join/solidChainSurface";
import { AutoMovieEngineSolidIntersection } from "../../geometry/AutoMovieEngineSolidIntersection";
import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { AutoMovieEngineSolidTrim } from "../../geometry/AutoMovieEngineSolidTrim";
import { AutoMovieEngineViewLoft } from "../../geometry/AutoMovieEngineViewLoft";
import { constructionPortRealize } from "../construction-port/constructionPortRealize";
import { constructionProfileRealize } from "../construction-profile/constructionProfileRealize";
import { constructionProfileSkin } from "../construction-profile/constructionProfileSkin";
import { closeConstructionSkin } from "../construction-skin/closeConstructionSkin";
import { meshConstructionSkin } from "../construction-skin/meshConstructionSkin";
import { constructionSplitRealize } from "../construction-split/constructionSplitRealize";
import { fairSolidMesh } from "../solid-chart-mesh/fairSolidMesh";
import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";
import type { IRealizeConstructionRegion } from "./IRealizeConstructionRegion";
import { admitConstruction } from "./admitConstruction";
import { constructionContactPort } from "./constructionContactPort";
import { constructionContinuationRealize } from "./constructionContinuationRealize";
import { createConstructionSeeds } from "./createConstructionSeeds";
import { createConstructionSharedLoop } from "./createConstructionSharedLoop";
import { createConstructionWidths } from "./createConstructionWidths";
import { parameterConstructionViews } from "./parameterConstructionViews";
import { partConstructionViews } from "./partConstructionViews";
import { pointConstructionViews } from "./pointConstructionViews";
import { restoreConstructionState } from "./restoreConstructionState";
import { snapConstructionState } from "./snapConstructionState";
import { tracedConstructionWidths } from "./tracedConstructionWidths";

/**
 * Realize operator and boundary records with no final skin when explicitly
 * requested.
 */
export function realizeConstruction(
  construction: IAutoMovieConstruction,
  props: IAutoMovieConstructionRealization.IWithoutSkinProps,
): IAutoMovieConstructionRealization.IWithoutSkin;

/**
 * Realize the normal required mesh when the skin request is omitted or true.
 */
export function realizeConstruction(
  construction: IAutoMovieConstruction,
  props: IAutoMovieConstructionRealization.IWithSkinProps,
): IAutoMovieConstructionRealization.IRealization;

/**
 * A runtime boolean request returns either result; callers must distinguish
 * mesh from null.
 */
export function realizeConstruction(
  construction: IAutoMovieConstruction,
  props: IAutoMovieConstructionRealization.IProps,
):
  | IAutoMovieConstructionRealization.IRealization
  | IAutoMovieConstructionRealization.IWithoutSkin;

/**
 * Realize a construction tree: loft declared views or explicit complete
 * sources, apply joins, continuation, splits
 * (`constructionSplitRealize`: an open end split into two children's
 * bands, published with the chains) and trims in containment order, and draw
 * the body of trimmed faces as one skin sharing every boundary.
 *
 * An original profile node resolves its complete declaration and actual
 * functions from the call-owned profiles map; its qualified family/piece faces
 * retain their source atlas and shared boundaries without a sampled chain. Only
 * actual collapsed loop ends receive source Point0 fans. A node whose premise
 * breaks is left out with its diagnostic: a view part's broken station leaves
 * that station out, a join or a continuation that cannot keep its premises
 * leaves its part's whole subtree out and its host standing as it was, and a
 * trim that cannot keep its premises leaves its face uncut, so every admitted
 * tree realizes. Admission runs before any work and refuses the whole call by
 * throwing: a chord tolerance that is not positive, a node outside the closed
 * union, a name used twice, or a seed, continuation or trim naming a face that
 * is not a view part (or, where a blend may serve, a join) of the right
 * subtree. A trim's feet are solved to a thousandth of the chord tolerance. A
 * face's open end closes on its pole by a fan; an end with neither a pole nor a
 * shared ring stays open.
 * Parameter construction: The tree, metres and radians.
 * Parameter props: Positive metre chord tolerance, default-on skin and optional
 * immutable evaluated millimetre sources for explicit leaves.
 * Returns: The realization.
 */
export function realizeConstruction(
  construction: IAutoMovieConstruction,
  props: IAutoMovieConstructionRealization.IProps,
):
  | IAutoMovieConstructionRealization.IRealization
  | IAutoMovieConstructionRealization.IWithoutSkin {
  const admitted: ReturnType<typeof admitConstruction> = props.chord <= 0
    ? refuseGeometry(
        "construction",
        `realizeAutoMovieConstruction: chord ${props.chord} m is not positive`,
        { path: "$input.chord", value: props.chord },
      )
    : admitConstruction(construction.root);
  if (!admitted.success) throw new Error(readGeometryFailureReason(admitted));

  /**
   * The call's request, read once without changing construction admission.
   */
  const withSkin: boolean = props.skin !== false;
  const chord: number = props.chord * CONSTRUCTION_VIEWS_SCALE;
  const body: IAutoMovieSolidBody.IBody = AutoMovieEngineSolidBody.create(
    construction.name,
    [],
  );
  const state: IAutoMovieConstructionState.IState = {
    faces: new Map(),
    chains: new Map(),
    chainList: [],
    chainSurfaces: [],
    blendSurfaces: [],
    joins: [],
    trims: [],
    diagnostics: [],
    overrides: new Map(),
  };
  /**
   * Append a named premise and its original findings.
   */
  function report(
    node: string, contract: string, detail: string,
    findings?: IAutoMovieConstructionState.IState["diagnostics"][number]["findings"],
  ): void {
    state.diagnostics.push({
      node, contract, detail,
      ...(findings === undefined ? {} : { findings }),
    });
  }

  /**
   * Preserve each operator diagnostic's order under its construction node.
   */
  function absorb(
    node: string,
    list: readonly IAutoMovieLoftContract.IDiagnostic[],
    findings?: IAutoMovieConstructionState.IState["diagnostics"][number]["findings"],
  ): void {
    for (let i: number = 0; i < list.length; ++i) {
      const d: IAutoMovieLoftContract.IDiagnostic = list[i]!;
      const own: readonly IAutoMovieGeometryError[] | undefined = d.findings;
      const original: readonly IAutoMovieGeometryError[] | undefined =
        i === 0 && findings !== undefined
          ? own === undefined
            ? findings
            : [...own, ...findings.filter((item: IAutoMovieGeometryError): boolean => !own.includes(item))]
          : own;
      report(node, d.contract, d.detail, original);
    }
    if (list.length === 0 && findings !== undefined)
      report(node, "construction", findings.map((finding: IAutoMovieGeometryError): string => finding.reason).join("\n"), findings);
  }

  /**
   * Resolve each leaf once, then loft the actual definition before publishing
   * any face.
   */
  function view(
    node: IAutoMovieConstructionView | IAutoMovieConstructionSource,
  ): void {
    try {
      const part: IAutoMovieResult<IAutoMovieViewPart, IAutoMovieGeometryError, null> =
        partConstructionViews(node, props.sources);
      if (part.warnings !== undefined)
        for (const warning of part.warnings)
          report(node.name, "surface", warning.reason, [warning]);
      if (!part.success)
        return report(
          node.name,
          node.type === "source" ? "source" : "axis",
          readGeometryFailureReason(part),
          part.errors,
        );
      const loft: IAutoMovieViewLoft.IResult = AutoMovieEngineViewLoft.create(
        part.value,
      );
      absorb(node.name, loft.diagnostics);
      if (loft.chain === null) return;
      let chain: IAutoMovieLoftChain = loft.chain;
      const override: IAutoMovieConstructionState.IOverride | undefined =
        state.overrides.get(node.name);
      if (override !== undefined) {
        const replaced: IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> =
          override.apply(chain);
        if (replaced.warnings !== undefined)
          for (const warning of replaced.warnings)
            report(node.name, "surface", warning.reason, [warning]);
        if (!replaced.success) {
          override.error = readGeometryFailureReason(replaced);
          override.findings = replaced.errors;
        }
        else {
          chain = replaced.value;
          override.applied = true;
        }
      }
      const resealed: ReturnType<typeof solidChainSurface> | null = override?.applied === true
        ? solidChainSurface(chain)
        : null;
      if (resealed?.warnings !== undefined)
        for (const warning of resealed.warnings)
          report(node.name, "surface", warning.reason, [warning]);
      if (resealed?.success === false)
        return report(node.name, "surface", readGeometryFailureReason(resealed), resealed.errors);
      const surface: IAutoMovieSolidSurface | null = resealed?.value ?? loft.surface;
      if (surface === null)
        return report(
          node.name,
          "surface",
          "the lofted chain carries no jets or its middle section is degenerate",
        );
      const [first, last]: [number, number] = surface.domain ?? [
        chain.layers[0]!.y,
        chain.layers[chain.layers.length - 1]!.y,
      ];
      const tips: number[] = [chain.pole, chain.opposite].flatMap(
        (pole: IAutoMovieLoftChain["pole"]): number[] =>
          pole?.source === undefined ? [] : [pole.source.station],
      );
      const stations: ReturnType<typeof AutoMovieEngineLoftStations.bisect> = AutoMovieEngineLoftStations.bisect(chain, first, last, chord);
      if (stations.warnings !== undefined)
        for (const warning of stations.warnings)
          report(node.name, "surface", warning.reason, [warning]);
      if (!stations.success)
        return report(node.name, "surface", readGeometryFailureReason(stations), stations.errors);
      const index: number =
        body.faces.push({
          surface,
          stations: stations.value.filter((station: number): boolean => !tips.includes(station)),
          // The chain's own ring phases: declared (`IAutoMovieLoftChain.phases`), or uniform.
          phases:
            chain.phases !== undefined
              ? [...chain.phases]
              : Array.from(
                  { length: chain.samples },
                  (_: unknown, k: number): number =>
                    (2 * Math.PI * k) / chain.samples,
                ),
          cycles: [],
        }) - 1;
      state.faces.set(node.name, index);
      state.chains.set(node.name, chain);
      state.chainList.push(chain);
      state.chainSurfaces.push(surface);
    } catch (error: unknown) {
      if (node.type !== "source") throw error;
      const reason: string = error instanceof Error ? error.message : String(error);
      const failure: ReturnType<typeof refuseGeometry> = refuseGeometry("surface", reason, {
        path: "$input.root",
        value: node.name,
      });
      return report(
        node.name,
        "source",
        `evaluated source ${node.source} failed while preparing its face: ${reason}`,
        failure.errors,
      );
    }
  }

  /**
   * Realize the part transactionally against the host already retained by this
   * node.
   */
  function join(node: IAutoMovieConstructionJoin): void {
    walk(node.host);
    const snapshot: IAutoMovieConstructionState.ISnapshot =
      snapConstructionState(body, state);
    walk(node.part);
    /**
     * Restore the same host checkpoint when this join cannot be retained.
     */
    function fail(
      contract: string,
      detail: string,
      findings?: readonly IAutoMovieGeometryError[],
    ): void {
      report(node.name, contract, detail, findings);
      restoreConstructionState(body, state, snapshot);
    }
    const partIndex: number | undefined = state.faces.get(node.seed.partFace);
    const hostIndex: number | undefined = state.faces.get(node.seed.hostFace);
    if (partIndex === undefined || partIndex < snapshot.faces)
      return fail(
        "seed face",
        `the part face ${node.seed.partFace} was not realized`,
      );
    if (hostIndex === undefined || hostIndex >= snapshot.faces)
      return fail(
        "seed face",
        `the host face ${node.seed.hostFace} was not realized`,
      );
    const partSurface: IAutoMovieSolidSurface = body.faces[partIndex]!.surface;
    const { atlas, index }: ReturnType<typeof AutoMovieEngineSolidBody.atlas> =
      AutoMovieEngineSolidBody.atlas(body, partIndex);
    const face: number = index.indexOf(hostIndex);
    const tolerance: number = node.tolerance * CONSTRUCTION_VIEWS_SCALE;
    // A mixed join declares its contact as a loop both surfaces share, so nothing is seeded or traced (`AutoMovieEngineConstructionSharedLoop`).
    let input: IAutoMovieSolidBody.IMerge["join"];
    if (node.loop !== undefined) {
      const prepared: IAutoMovieConstructionSharedLoop.IResult =
        createConstructionSharedLoop(node, partSurface, atlas, face);
      if (prepared.warnings !== undefined)
        for (const warning of prepared.warnings)
          report(node.name, warning.contract, warning.reason, [warning]);
      if (!prepared.success) {
        for (const error of prepared.errors)
          report(node.name, error.contract, error.reason, [error]);
        return restoreConstructionState(body, state, snapshot);
      }
      input = prepared.value.join;
    } else {
      const layers: number[] = state.chains
        .get(node.seed.partFace)!
        .layers.map((l: IAutoMovieLoftChain.ILayer): number => l.y);
      const seedResult: IAutoMovieResult<IAutoMovieSolidIntersection.IInput["seed"], IAutoMovieGeometryError, null> = createConstructionSeeds(
        node.seed,
        partSurface,
        layers,
        atlas.faces[face]!,
        face,
        tolerance,
      );
      if (seedResult.warnings !== undefined)
        for (const warning of seedResult.warnings)
          report(node.name, "seed", warning.reason, [warning]);
      if (!seedResult.success)
        return fail("seed", readGeometryFailureReason(seedResult), seedResult.errors);
      const seed: IAutoMovieSolidIntersection.IInput["seed"] = seedResult.value;
      const parameter: IAutoMovieSolidIntersection.IParameter =
        parameterConstructionViews(node.parameter);
      let traced: IAutoMovieConstructionWidths.ITraced | null = null;
      if (
        node.contactPort !== undefined ||
        tracedConstructionWidths(node.partWidth) ||
        tracedConstructionWidths(node.hostWidth)
      ) {
        const r: IAutoMovieSolidIntersection.IResult =
          AutoMovieEngineSolidIntersection.trace({
            part: partSurface,
            host: atlas,
            seed,
            parameter,
            count: node.count,
            tolerance,
            grazing: node.grazing,
          });
        if (
          r.curve === null ||
          (node.contactPort !== undefined && r.diagnostics.length !== 0)
        ) {
          absorb(node.name, r.diagnostics);
          return restoreConstructionState(body, state, snapshot);
        }
        traced = {
          curve: r.curve,
          part: partSurface,
          host: atlas,
          diff: node.kind === "diff",
        };
      }
      const width: IAutoMovieResult<IAutoMovieSolidJoin.IInput["width"], IAutoMovieGeometryError, null> =
        createConstructionWidths(
          node.partWidth,
          node.hostWidth,
          parameter.kind === "phase",
          traced,
        );
      if (width.warnings !== undefined)
        for (const warning of width.warnings)
          report(node.name, "width", warning.reason, [warning]);
      if (!width.success) return fail("width", readGeometryFailureReason(width), width.errors);
      input = {
        seed,
        parameter,
        count: node.count,
        tolerance,
        grazing: node.grazing,
        width: width.value,
        ...(traced === null ? {} : { curve: traced.curve }),
        ...(node.clamp === true ? { clamp: true } : {}),
      };
    }
    if (node.kind === "diff") body.faces[partIndex]!.inverted = true;
    const attempted: ReturnType<typeof AutoMovieEngineSolidBodyMerge.merge> = AutoMovieEngineSolidBodyMerge.merge(body, {
      name: node.name,
      kind: node.kind,
      part: partIndex,
      join: input,
      count: node.count,
      rows: node.rows,
      ...(node.interiorGuide === undefined
        ? {}
        : { interiorGuide: node.interiorGuide }),
    });
    if (attempted.warnings !== undefined)
      for (const warning of attempted.warnings)
        report(node.name, "merge", warning.reason, [warning]);
    const merged: IAutoMovieSolidBody.IMerged = attempted.value;
    if (merged.blend === null || merged.join === null) {
      if (
        node.contactPort !== undefined &&
        input.curve !== undefined &&
        state.chains.has(node.seed.hostFace)
      ) {
        const part: IAutoMovieLoftChain | undefined =
          state.chains.get(node.seed.partFace);
        const port: ReturnType<typeof constructionContactPort> | null = part === undefined
          ? null
          : constructionContactPort(
              node,
              input.curve,
              atlas.faces[face]!,
              face,
              part.layers[0]!.y,
              node.contactPort * CONSTRUCTION_VIEWS_SCALE,
            );
        if (port?.warnings !== undefined)
          for (const warning of port.warnings)
            report(node.name, "contact port", warning.reason, [warning]);
        if (port !== null && !port.success)
          for (const error of port.errors)
            report(node.name, "contact port", error.reason, [error]);
        if (port?.success && port.value !== null) {
          constructionPortRealize(port.value, body, state, walk, report, snapshot);
          if (!state.faces.has(node.name))
            absorb(node.name, merged.diagnostics, attempted.success ? undefined : attempted.errors);
          return;
        }
      }
      absorb(node.name, merged.diagnostics, attempted.success ? undefined : attempted.errors);
      return restoreConstructionState(body, state, snapshot);
    }
    absorb(node.name, merged.diagnostics);
    const blendFace: number = body.faces.length - 1;
    state.faces.set(node.name, blendFace);
    state.blendSurfaces.push(body.faces[blendFace]!.surface);

    // The blend's band, faired once the skin is drawn (`IAutoMovieConstructionJoin.fair`).
    if (node.fair !== undefined)
      (state.fairs ??= []).push({
        surface: body.faces[blendFace]!.surface,
        radius: node.fair * CONSTRUCTION_VIEWS_SCALE,
      });
    state.joins.push({
      name: node.name,
      hostFace: node.seed.hostFace,
      partFace: node.seed.partFace,
      join: merged.join,
      blend: merged.blend,
    });
  }

  /**
   * Publish a shared open end only after the part's actual boundary is
   * realized.
   */
  function continuation(node: IAutoMovieConstructionContinuation): void {
    constructionContinuationRealize(node, body, state, walk, report);
  }

  /**
   * Leave the existing face unchanged when the declared trim cannot be
   * prepared.
   */
  function trim(node: IAutoMovieConstructionTrim): void {
    walk(node.host);
    const index: number | undefined = state.faces.get(node.face);
    if (index === undefined)
      return report(
        node.name,
        "trim face",
        `the face ${node.face} was not realized`,
      );
    const surface: IAutoMovieSolidSurface = body.faces[index]!.surface;
    const result: IAutoMovieSolidTrim.IResult = AutoMovieEngineSolidTrim.create(
      surface,
      node.landmarks.map(pointConstructionViews),
      node.guesses.map(
        ({
          station,
          phase,
        }: IAutoMovieConstructionChartPoint): AutoMovieEngineSolidTrim.IGuess => ({
          station: station * CONSTRUCTION_VIEWS_SCALE,
          phase,
        }),
      ),
      chord / 1000,
    );
    absorb(node.name, result.diagnostics, result.errors);
    if (result.warnings !== undefined)
      for (const warning of result.warnings)
        report(node.name, "trim", warning.reason, [warning]);
    if (result.trim === null) return;
    const t: IAutoMovieSolidTrim.ITrim = result.trim;
    const count: number =
      AutoMovieEngineSolidTrim.DENSITY * node.landmarks.length;
    const chart: [number, number][] = Array.from(
      { length: count },
      (_: unknown, m: number): [number, number] => {
        const at: [number, number, number, number] = t.at(
          (2 * Math.PI * m) / count,
        );
        return [at[0], at[1]];
      },
    );
    const points: AutoMovieVector3Tuple[] = [];
    for (const [u, v] of chart) {
      const sampled: ReturnType<IAutoMovieSolidSurface["jet"]> = surface.jet(u, v);
      if (sampled.warnings !== undefined)
        for (const warning of sampled.warnings)
          report(node.name, "trim", warning.reason, [warning]);
      if (!sampled.success)
        return report(node.name, "trim", readGeometryFailureReason(sampled), sampled.errors);
      points.push(sampled.value.p);
    }
    const owner: number = AutoMovieEngineSolidMeshWrite.owner(body.mesh, surface);
    const vertices: number[] = points.map((point: AutoMovieVector3Tuple, m: number): number =>
      AutoMovieEngineSolidMeshWrite.vertex(
        body.mesh,
        point,
        owner,
        chart[m]![0],
        chart[m]![1],
      ),
    );
    body.faces[index]!.cycles.push({
      kind: "hole",
      vertices,
      chart,
      neighbours: chart.map(
        (c: [number, number], m: number): IAutoMovieSolidCycle.INeighbour => ({
          face: -1,
          from: c,
          to: chart[(m + 1) % count]!,
        }),
      ),
    });
    state.trims.push(t);
  }

  /**
   * Dispatch only the closed construction union in containment order.
   */
  function walk(node: IAutoMovieConstructionNode): void {
    switch (node.type) {
      case "view":
      case "source":
        return view(node);
      case "profile":
        return constructionProfileRealize(
          node,
          props.profiles,
          body,
          state,
          chord,
        );
      case "join":
        return join(node);
      case "continue":
        return continuation(node);
      case "split":
        return constructionSplitRealize(node, body, state, walk, report);
      case "port":
        return constructionPortRealize(node, body, state, walk, report);
      case "trim":
        return trim(node);
    }
  }

  walk(construction.root);
  if (withSkin) {
    const drawn: ReturnType<typeof AutoMovieEngineSolidBody.draw> = AutoMovieEngineSolidBody.draw(body);
    if (drawn.warnings !== undefined)
      for (const warning of drawn.warnings)
        report(warning.face, "face triangulation", warning.reason, [warning]);
    if (!drawn.success)
      for (const error of drawn.errors)
        report(error.face, "face triangulation", error.reason, [error]);
    const open: IAutoMovieSolidMesh.IOpen[][] = drawn.value;
    const skin: ReturnType<typeof closeConstructionSkin> =
      closeConstructionSkin(body, state, open);
    if (!skin.success)
      report(construction.name, "skin", readGeometryFailureReason(skin), skin.errors);
    if (skin.warnings !== undefined)
      for (const warning of skin.warnings)
        report(construction.name, "skin", warning.reason, [warning]);
    constructionProfileSkin(body, state.profileEnds ?? [], open, report);

    // The fills a split or a merge declares, and the construction's own fills about its datum points (`IAutoMovieConstruction.fills`), once
    // every face is drawn and closed, so each region reads the whole skin round it. A region about a surface (a merge's blend) starts from
    // every vertex that surface owns; a datum's disc is centred on the skin vertex nearest it.
    const regions: IRealizeConstructionRegion[] = (state.fairs ?? [])
      .map(
        (
          fair: NonNullable<
            IAutoMovieConstructionState.IState["fairs"]
          >[number],
        ): IRealizeConstructionRegion => {
          if (fair.surface === undefined)
            return { vertices: fair.vertices ?? [], radius: fair.radius };
          const owner: number = AutoMovieEngineSolidMeshWrite.owner(
            body.mesh,
            fair.surface,
          );
          const vertices: number[] = [];
          for (let v: number = 0; 3 * v < body.mesh.positions.length; ++v)
            if (body.mesh.coordinates[3 * v] === owner) vertices.push(v);
          return { vertices, radius: fair.radius };
        },
      )
      .filter(
        (fair: IRealizeConstructionRegion): boolean => fair.vertices.length > 0,
      );
    for (const [k, fill] of (construction.fills ?? []).entries()) {
      const radius: number = fill.radius * CONSTRUCTION_VIEWS_SCALE;
      if (radius <= 0) {
        report(
          construction.name,
          "fill",
          `fill ${k}: its radius is not positive`,
        );
        continue;
      }
      let point: AutoMovieVector3Tuple;
      if ("point" in fill) {
        point = [
          fill.point[0] * CONSTRUCTION_VIEWS_SCALE,
          fill.point[1] * CONSTRUCTION_VIEWS_SCALE,
          fill.point[2] * CONSTRUCTION_VIEWS_SCALE,
        ];
      } else {
        const { face, stationShare, phase }: typeof fill.anchor = fill.anchor;
        const index: number | undefined = state.faces.get(face);
        const surface: IAutoMovieSolidSurface | undefined =
          index === undefined ? undefined : body.faces[index]?.surface;
        if (
          surface?.domain === undefined ||
          stationShare < 0 ||
          stationShare > 1
        ) {
          report(
            construction.name,
            "fill",
            `fill ${k}: invalid anchor on ${face}`,
          );
          continue;
        }
        const [start, end]: [number, number] = surface.domain;
        const station: number =
          stationShare === 1 ? end : start + stationShare * (end - start);
        if (surface.point !== undefined) {
          const sampled: ReturnType<NonNullable<IAutoMovieSolidSurface["point"]>> =
            surface.point(station, phase);
          if (sampled.warnings !== undefined)
            for (const warning of sampled.warnings)
              report(construction.name, "fill", warning.reason, [warning]);
          if (!sampled.success) {
            report(construction.name, "fill", readGeometryFailureReason(sampled), sampled.errors);
            continue;
          }
          point = sampled.value;
        } else {
          const sampled: ReturnType<IAutoMovieSolidSurface["jet"]> = surface.jet(station, phase);
          if (sampled.warnings !== undefined)
            for (const warning of sampled.warnings)
              report(construction.name, "fill", warning.reason, [warning]);
          if (!sampled.success) {
            report(construction.name, "fill", readGeometryFailureReason(sampled), sampled.errors);
            continue;
          }
          point = sampled.value.p;
        }
      }
      const positions: number[] = body.mesh.positions;
      let nearest: number = -1;
      let distance: number = Infinity;
      for (let v: number = 0; 3 * v < positions.length; v++) {
        const d: number = Math.hypot(
          positions[3 * v]! - point[0],
          positions[3 * v + 1]! - point[1],
          positions[3 * v + 2]! - point[2],
        );
        if (d < distance) [nearest, distance] = [v, d];
      }
      if (distance > radius) {
        report(
          construction.name,
          "fill",
          `fill ${k}: no skin vertex lies within its radius of its point (nearest ${distance / CONSTRUCTION_VIEWS_SCALE} m)`,
        );
        continue;
      }
      regions.push({ vertices: [nearest], radius });
    }
    const faired: ReturnType<typeof fairSolidMesh> = fairSolidMesh(body.mesh, regions);
    if (faired.warnings !== undefined)
      for (const warning of faired.warnings)
        report(construction.name, "fill", warning.reason, [warning]);
    if (!faired.success)
      for (const error of faired.errors)
        report(construction.name, "fill", error.reason, [error]);
  }
  const published: IAutoMovieSolidBody.IPublished =
    AutoMovieEngineSolidBody.publish(body);

  /**
   * Shared result fields in their original order, before either mesh variant.
   */
  const records: Omit<
    IAutoMovieConstructionRealization.IRealization,
    "mesh" | "diagnostics"
  > = {
    name: construction.name,
    chains: state.chainList,
    surfaces: [
      ...state.chainSurfaces,
      ...state.blendSurfaces,
      ...(state.profiles ?? []).flatMap(
        (
          profile: NonNullable<
            IAutoMovieConstructionState.IState["profiles"]
          >[number],
        ): IAutoMovieSolidSurface[] => [...profile.originals.values()],
      ),
    ],
    profiles: state.profiles ?? [],
    joins: state.joins,
    trims: state.trims,
    body: published,
  };
  return withSkin
    ? {
        ...records,
        mesh: meshConstructionSkin(body),
        diagnostics: state.diagnostics,
      }
    : { ...records, mesh: null, diagnostics: state.diagnostics };
}
