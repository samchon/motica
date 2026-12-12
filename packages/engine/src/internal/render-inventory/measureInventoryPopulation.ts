import type {
  AutoMovieRenderMetric,
  IAutoMovieCompiledInstancePrototype,
  IAutoMovieMeasureRenderPopulation,
  IAutoMovieModel,
  IAutoMovieRenderModelCost,
  IAutoMovieRenderOwnerCost,
  IAutoMovieRenderSubject,
  IAutoMovieSemanticMaskEntry,
  IAutoMovieSpace,
  IAutoMovieTessellation,
} from "@automovie/interface";

import { AutoMovieEngineIndexBytes } from "../../render/AutoMovieEngineIndexBytes";
import { AutoMovieEngineNormalBytes } from "../../render/AutoMovieEngineNormalBytes";
import { AutoMovieEnginePositionBytes } from "../../render/AutoMovieEnginePositionBytes";
import { tessellateSurface } from "../primitive-meshing/tessellateSurface";
import { measureRenderModel } from "./measureRenderModel";
import { prepareRenderModelCitations } from "./prepareRenderModelCitations";

/**
 * Account for staged and compact populations before simulation and frame
 * passes.
 */
export function measureInventoryPopulation(
  props: IAutoMovieMeasureRenderPopulation.IProps,
): IAutoMovieMeasureRenderPopulation.IResult {
  const {
    subject,
    nodeIndex,
    model,
    costs,
    drawnModels,
    flattenedModels,
    add,
  }: {
    subject: IAutoMovieRenderSubject;
    nodeIndex: Map<string, IAutoMovieSemanticMaskEntry>;
    model: (id: string, cited: string) => IAutoMovieModel;
    costs: Map<string, IAutoMovieRenderModelCost>;
    drawnModels: Set<string>;
    flattenedModels: Set<string>;
    add: (
      owner: string,
      source: string,
      metric: AutoMovieRenderMetric,
      cost: number,
      kind?: IAutoMovieRenderOwnerCost["kind"],
    ) => void;
  } = props;
  // --- every drawn model, measured once at its agreed tier ------------------
  for (const [id, citation] of prepareRenderModelCitations(subject, model))
    costs.set(id, measureRenderModel(citation.model, citation.tier));

  // --- ordinary scene nodes -------------------------------------------------
  let triangles: number = 0;
  let vertices: number = 0;
  let drawCalls: number = 0;
  for (const node of subject.scene.nodes) {
    const cost: IAutoMovieRenderModelCost = costs.get(node.model)!;
    drawnModels.add(cost.model);
    triangles += cost.triangles;
    vertices += cost.vertices;
    drawCalls += cost.parts;
    const entry: IAutoMovieSemanticMaskEntry | undefined = nodeIndex.get(
      node.id,
    );
    const owner: string = entry === undefined ? `node:${node.id}` : entry.id;
    // A staged prop is edited in the scene; a lowered building element is
    // edited in the building that produced it. Keying off the entry's KIND and
    // not merely its presence is what keeps a prop from being reported at a
    // building path nobody can open.
    const source: string =
      entry?.kind === "element"
        ? `builtEnvironments[].elements["${node.id}"]`
        : `scene.nodes["${node.id}"]`;
    add(owner, source, "triangles", cost.triangles);
    add(owner, source, "vertices", cost.vertices);
    add(owner, source, "drawCalls", cost.parts);
    add(owner, source, "nodes", 1);
  }

  // --- the standable ground -------------------------------------------------
  const space: IAutoMovieSpace | null = subject.scene.space ?? null;
  let groundBytes: number = 0;
  if (space !== null) {
    // Measured through the SAME tessellator the viewer draws the ground with,
    // so the ground is counted exactly rather than left out. Leaving it out was
    // the tempting shortcut and the wrong one: a triangle budget that quietly
    // excludes the floor is a budget that clears a scene it never measured.
    // A footprint enclosing no area tessellates to nothing and the viewer draws
    // no mesh for it, so it costs nothing here either.
    const owner: string = `node:${space.id}`;
    let groundTriangles: number = 0;
    let groundVertices: number = 0;
    let groundDraws: number = 0;
    for (const surface of space.surfaces) {
      const mesh: IAutoMovieTessellation | null = tessellateSurface(surface);
      if (mesh === null) continue;
      ++groundDraws;
      groundTriangles += mesh.indices.length / 3;
      groundVertices += mesh.positions.length / 3;
      groundBytes +=
        (mesh.positions.length / 3) *
          (AutoMovieEnginePositionBytes + AutoMovieEngineNormalBytes) +
        mesh.indices.length * AutoMovieEngineIndexBytes;
    }
    triangles += groundTriangles;
    vertices += groundVertices;
    drawCalls += groundDraws;
    add(owner, "scene.space.surfaces", "triangles", groundTriangles);
    add(owner, "scene.space.surfaces", "vertices", groundVertices);
    add(owner, "scene.space.surfaces", "drawCalls", groundDraws);
    add(owner, "scene.space.surfaces", "geometryBytes", groundBytes);
    add(owner, "scene.space.surfaces", "nodes", 1);
  }

  // --- instanced sets -------------------------------------------------------
  let instanceSlots: number = 0;
  let instanceChunks: number = 0;
  for (const instanceSet of subject.instanceSets ?? []) {
    const prototypes: IAutoMovieCompiledInstancePrototype[] =
      instanceSet.prototypes;
    let worstTriangles: number = 0;
    let worstVertices: number = 0;
    let partsPerChunk: number = 0;
    for (const prototype of prototypes) {
      let prototypeParts: number = 0;
      for (const lod of prototype.lod) {
        const cost: IAutoMovieRenderModelCost = costs.get(lod.runtimeModel)!;
        drawnModels.add(cost.model);
        flattenedModels.add(cost.model);
        worstTriangles = Math.max(worstTriangles, cost.triangles);
        worstVertices = Math.max(worstVertices, cost.vertices);
        prototypeParts = Math.max(prototypeParts, cost.parts);
      }
      partsPerChunk += prototypeParts;
    }
    const owner: string = `instance-set:${instanceSet.id}`;
    const source: string = `world.instanceSets["${instanceSet.id}"]`;
    const setDraws: number = instanceSet.chunks.length * partsPerChunk;
    instanceSlots += instanceSet.count;
    instanceChunks += instanceSet.chunks.length;
    triangles += instanceSet.count * worstTriangles;
    vertices += instanceSet.count * worstVertices;
    drawCalls += setDraws;
    add(owner, source, "triangles", instanceSet.count * worstTriangles);
    add(owner, source, "vertices", instanceSet.count * worstVertices);
    add(owner, source, "drawCalls", setDraws);
    add(owner, source, "instanceSlots", instanceSet.count);
    add(owner, source, "instanceChunks", instanceSet.chunks.length);
    add(owner, source, "instanceSets", 1);
  }

  let simulatedNodes: number = 0;

  // --- compact formations --------------------------------------------------
  // Promoted heroes are ordinary scene nodes above. Every other member is one
  // instance in exactly one camera-selected LOD batch, so the most expensive
  // tier times the anonymous population is the safe frame bound. A chunk can
  // select only one tier, which makes its draw bound the largest part count,
  // not the sum of every mutually-exclusive representation.
  for (const formation of subject.formations ?? []) {
    let worstTriangles: number = 0;
    let worstVertices: number = 0;
    let worstParts: number = 0;
    for (const lod of formation.lod) {
      const cost: IAutoMovieRenderModelCost = costs.get(lod.runtimeModel)!;
      drawnModels.add(cost.model);
      flattenedModels.add(cost.model);
      worstTriangles = Math.max(worstTriangles, cost.triangles);
      worstVertices = Math.max(worstVertices, cost.vertices);
      worstParts = Math.max(worstParts, cost.parts);
    }
    const owner: string = `formation:${formation.id}`;
    const source: string = `formations["${formation.id}"]`;
    const formationTriangles: number =
      formation.anonymousCount * worstTriangles;
    const formationVertices: number = formation.anonymousCount * worstVertices;
    const formationDraws: number = formation.chunks.length * worstParts;
    triangles += formationTriangles;
    vertices += formationVertices;
    drawCalls += formationDraws;
    instanceSlots += formation.anonymousCount;
    instanceChunks += formation.chunks.length;
    add(owner, source, "triangles", formationTriangles);
    add(owner, source, "vertices", formationVertices);
    add(owner, source, "drawCalls", formationDraws);
    add(owner, source, "instanceSlots", formation.anonymousCount);
    add(owner, source, "instanceChunks", formation.chunks.length);
    add(owner, source, "nodes", 1);
    ++simulatedNodes;
  }

  return {
    triangles,
    vertices,
    drawCalls,
    space,
    groundBytes,
    instanceSlots,
    instanceChunks,
    simulatedNodes,
  };
}
