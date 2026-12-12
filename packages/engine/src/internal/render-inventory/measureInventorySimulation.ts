import type {
  AutoMovieRenderMetric,
  IAutoMovieFluidBudget,
  IAutoMovieMeasureRenderSimulation,
  IAutoMoviePlantingBudget,
  IAutoMovieRenderAnalysisGap,
  IAutoMovieRenderOwnerCost,
  IAutoMovieRenderSubject,
  IAutoMovieRenderWaterBody,
  IAutoMovieSoftBodyBudget,
} from "@automovie/interface";

import { AutoMovieEngineFlowBytes } from "../../render/AutoMovieEngineFlowBytes";
import { AutoMovieEngineIndexBytes } from "../../render/AutoMovieEngineIndexBytes";
import { AutoMovieEngineNormalBytes } from "../../render/AutoMovieEngineNormalBytes";
import { AutoMovieEnginePositionBytes } from "../../render/AutoMovieEnginePositionBytes";
import { AutoMovieEngineUvBytes } from "../../render/AutoMovieEngineUvBytes";
import { AutoMovieEngineSoftBody } from "../../soft/AutoMovieEngineSoftBody";
import { fluidDomainBudget } from "../fluid-budget/fluidDomainBudget";
import { fluidSurfaceVertexCount } from "../fluid-surface/fluidSurfaceVertexCount";
import { plantingBudget } from "../planting-budget/plantingBudget";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IRenderSimulationBatch } from "./IRenderSimulationBatch";
import { measurePrototypeBytes } from "./measurePrototypeBytes";
import { readStatedPrototypeCost } from "./readStatedPrototypeCost";

/**
 * Extend prior counts with simulated drawable costs and explicit missing
 * inputs.
 */
export function measureInventorySimulation(
  props: IAutoMovieMeasureRenderSimulation.IProps,
): IAutoMovieMeasureRenderSimulation.IResult {
  const {
    subject,
    gaps,
    add,
    cite,
  }: {
    subject: IAutoMovieRenderSubject;
    triangles: number;
    vertices: number;
    drawCalls: number;
    instanceSlots: number;
    simulatedNodes: number;
    gaps: IAutoMovieRenderAnalysisGap[];
    add: (
      owner: string,
      source: string,
      metric: AutoMovieRenderMetric,
      cost: number,
      kind?: IAutoMovieRenderOwnerCost["kind"],
    ) => void;
    cite: (
      material: string | null,
      owner: string,
      source: string,
      cited: string,
    ) => void;
  } = props;
  let {
    triangles,
    vertices,
    drawCalls,
    instanceSlots,
    simulatedNodes,
  }: {
    subject: IAutoMovieRenderSubject;
    triangles: number;
    vertices: number;
    drawCalls: number;
    instanceSlots: number;
    simulatedNodes: number;
    gaps: IAutoMovieRenderAnalysisGap[];
    add: (
      owner: string,
      source: string,
      metric: AutoMovieRenderMetric,
      cost: number,
      kind?: IAutoMovieRenderOwnerCost["kind"],
    ) => void;
    cite: (
      material: string | null,
      owner: string,
      source: string,
      cited: string,
    ) => void;
  } = props;
  let simulatedBytes: number = 0;
  // --- bounded billboard effects ------------------------------------------
  // The viewer uploads one four-vertex plane and instances it up to the
  // builder-owned cap. Time sampling may draw fewer (including zero), but a
  // preflight bound must hold at the cue's peak rather than at frame zero.
  for (const effect of subject.effects ?? []) {
    const cap: number = effect.recipe.budget.maxParticles;
    if (cap <= 0)
      throw new Error(
        `render inventory cannot measure effect "${effect.id}": maxParticles must be a positive safe integer, but was ${cap}`,
      );
    const owner: string = `effect:${effect.id}`;
    const source: string = `effects["${effect.id}"]`;
    const effectTriangles: number = cap * 2;
    const effectVertices: number = cap * 4;
    const effectDraws: number = 1;
    triangles += effectTriangles;
    vertices += effectVertices;
    drawCalls += effectDraws;
    instanceSlots += cap;
    simulatedBytes +=
      4 *
        (AutoMovieEnginePositionBytes +
          AutoMovieEngineNormalBytes +
          AutoMovieEngineUvBytes) +
      6 * AutoMovieEngineIndexBytes;
    ++simulatedNodes;
    add(owner, source, "triangles", effectTriangles);
    add(owner, source, "vertices", effectVertices);
    add(owner, source, "drawCalls", effectDraws);
    add(owner, source, "instanceSlots", cap);
    add(owner, source, "nodes", 1);
    cite(null, owner, source, `effect "${effect.id}"`);
  }

  // --- simulated drawables --------------------------------------------------
  // Cloth, planting and water are drawn by the same renderer as everything
  // above and are held by no scene node, so a subject that measured only nodes,
  // ground and instance sets would report a triangle count for a room the
  // curtain, the fern bed and the pond are missing from. Every count here is
  // derived from the domain record alone: no solve has to run, which is the
  // whole point of refusing a production before the first step is integrated.
  let fluidCells: number = 0;
  let fluidParticles: number = 0;
  const unmeasured: string[] = [];

  for (const panel of subject.softBodies ?? []) {
    const owner: string = `soft-body:${panel.domain.id}`;
    const source: string = `softBodies["${panel.domain.id}"]`;
    // One vertex per particle and two triangles per lattice quad, read from the
    // domain's own budget rather than recomputed: a second copy of that
    // arithmetic here would keep answering with the old shape the day the panel
    // geometry changes. A lattice one particle wide holds no quad, so it is a
    // cord, it draws nothing, and the viewer hides it rather than submitting a
    // degenerate mesh.
    const cost: IAutoMovieSoftBodyBudget = AutoMovieEngineSoftBody.softBodyBudget(
      panel.domain,
    );
    const panelVertices: number = cost.particles;
    const panelTriangles: number = cost.triangles;
    const panelDraws: 1 | 0 = panelTriangles === 0 ? 0 : 1;
    const panelBytes: number =
      panelVertices *
        (AutoMovieEnginePositionBytes +
          AutoMovieEngineNormalBytes +
          AutoMovieEngineUvBytes) +
      panelTriangles * 3 * AutoMovieEngineIndexBytes;
    triangles += panelTriangles;
    vertices += panelVertices;
    drawCalls += panelDraws;
    simulatedBytes += panelBytes;
    ++simulatedNodes;
    add(owner, source, "triangles", panelTriangles);
    add(owner, source, "vertices", panelVertices);
    add(owner, source, "drawCalls", panelDraws);
    add(owner, source, "geometryBytes", panelBytes);
    add(owner, source, "nodes", 1);
    // A hidden mesh binds no material the renderer ever has to prepare, so a
    // cord costs its buffers and nothing else.
    if (panelDraws !== 0)
      cite(panel.material, owner, source, `soft body "${panel.domain.id}"`);
  }

  for (const planting of subject.plantings ?? []) {
    const owner: string = `planting:${planting.cluster.id}`;
    const source: string = `plantings["${planting.cluster.id}"]`;
    const budget: IAutoMoviePlantingBudget = plantingBudget({
      domain: planting.domain,
      cluster: planting.cluster,
    });
    // Two instanced batches, never two draws per member: that is the whole
    // reason a bed of forty ferns is affordable. A batch with no instance is
    // never built, or is hidden, so it submits nothing and binds nothing.
    //
    // A branch is drawn as whatever solid the renderer sweeps along it, so the
    // per-instance geometry is a renderer fact and not a recipe fact. Stating
    // it is what turns the geometry metrics from unmeasured into measured, and
    // withholding it leaves them unmeasured rather than guessed.
    const batches: IRenderSimulationBatch[] = [
      {
        part: "branch",
        instances: budget.worstCaseBranchInstances,
        material: planting.branchMaterial,
        cost: readStatedPrototypeCost(
          planting.branch,
          `planting "${planting.cluster.id}" branch`,
        ),
      },
      {
        part: "leaf",
        instances: budget.worstCaseLeafInstances,
        material: planting.leafMaterial,
        cost: readStatedPrototypeCost(
          planting.leaf,
          `planting "${planting.cluster.id}" leaf`,
        ),
      },
    ];
    let plantDraws: number = 0;
    let plantSlots: number = 0;
    let plantTriangles: number = 0;
    let plantVertices: number = 0;
    let plantBytes: number = 0;
    let stated: boolean = true;
    for (const batch of batches) {
      if (batch.instances === 0) continue;
      ++plantDraws;
      plantSlots += batch.instances;
      cite(
        batch.material,
        `${owner}/${batch.part}`,
        source,
        `planting "${planting.cluster.id}" ${batch.part}`,
      );
      if (batch.cost === null) {
        stated = false;
        continue;
      }
      plantTriangles += batch.instances * batch.cost.triangles;
      plantVertices += batch.instances * batch.cost.vertices;
      // The prototype buffers are uploaded once and reused by every instance,
      // which is exactly what makes instancing cheaper than duplication; the
      // per-instance matrices are the caller's stream and are not geometry.
      plantBytes += measurePrototypeBytes(batch.cost);
    }
    drawCalls += plantDraws;
    instanceSlots += plantSlots;
    ++simulatedNodes;
    add(owner, source, "drawCalls", plantDraws);
    add(owner, source, "instanceSlots", plantSlots);
    add(owner, source, "nodes", 1);
    if (!stated) {
      unmeasured.push(planting.cluster.id);
      continue;
    }
    triangles += plantTriangles;
    vertices += plantVertices;
    simulatedBytes += plantBytes;
    add(owner, source, "triangles", plantTriangles);
    add(owner, source, "vertices", plantVertices);
    add(owner, source, "geometryBytes", plantBytes);
  }
  if (unmeasured.length !== 0)
    for (const metric of ["triangles", "vertices", "geometryBytes"] as const)
      gaps.push({
        metric,
        status: "not-run",
        reason: `${unmeasured.length} planting cluster(s) state no drawn prototype cost, starting with "${[...unmeasured].sort(compareCodeUnits)[0]!}"`,
        remedy:
          "pass each planting cluster's branch and leaf prototype vertex and triangle counts, as the renderer builds them, in the subject's plantings list",
      });

  // --- water ----------------------------------------------------------------
  const bodies: readonly IAutoMovieRenderWaterBody[] =
    subject.waterBodies ?? [];
  const unsolved: IAutoMovieRenderWaterBody[] = bodies.filter(
    (body: IAutoMovieRenderWaterBody): boolean =>
      body.domain === null && body.cells === null,
  );
  if (unsolved.length !== 0)
    for (const metric of ["fluidCells", "fluidParticles"] as const)
      gaps.push({
        metric,
        status: "unsupported",
        reason: `${unsolved.length} declared water body/bodies carry no solver-proved cost, so this metric has no analysis behind it`,
        remedy:
          "bind each water body to its shallow-water domain, or supply its solver-derived cell and particle cost, or remove the declared water bodies",
      });
  for (const body of bodies) {
    const owner: string = `water-body:${body.id}`;
    const source: string = `waterBodies["${body.id}"]`;
    if (body.domain === null) {
      if (body.cells === null) continue;
      fluidCells += body.cells;
      fluidParticles += body.particles ?? 0;
      add(owner, source, "fluidCells", body.cells);
      add(owner, source, "fluidParticles", body.particles ?? 0);
      continue;
    }
    // A bound domain states its own cost exactly, so nothing is copied by hand
    // and nothing can drift from the record it describes.
    const budget: IAutoMovieFluidBudget =
      fluidDomainBudget(body.domain);
    fluidCells += budget.cells;
    fluidParticles += budget.sprayParticleCap;
    add(owner, source, "fluidCells", budget.cells);
    add(owner, source, "fluidParticles", budget.sprayParticleCap);
    // The renderer uploads the full vertex lattice. Triangle capacity uses
    // two per nonsolid cell, which may become wet at any solved step.
    const waterVertices: number = fluidSurfaceVertexCount(body.domain.grid);
    const waterTriangles: number = body.domain.solid.reduce(
      (count: number, solid: boolean): number => count + (solid ? 0 : 2),
      0,
    );
    const waterDraws: 1 | 0 = waterTriangles === 0 ? 0 : 1;
    const waterBytes: number =
      waterVertices *
        (AutoMovieEnginePositionBytes +
          AutoMovieEngineNormalBytes +
          AutoMovieEngineUvBytes +
          AutoMovieEngineFlowBytes) +
      waterTriangles * 3 * AutoMovieEngineIndexBytes;
    triangles += waterTriangles;
    vertices += waterVertices;
    drawCalls += waterDraws;
    simulatedBytes += waterBytes;
    ++simulatedNodes;
    add(owner, source, "triangles", waterTriangles);
    add(owner, source, "vertices", waterVertices);
    add(owner, source, "drawCalls", waterDraws);
    add(owner, source, "geometryBytes", waterBytes);
    add(owner, source, "nodes", 1);
    if (waterDraws !== 0)
      cite(body.material, owner, source, `water body "${body.id}"`);
  }

  return {
    triangles,
    vertices,
    drawCalls,
    instanceSlots,
    simulatedNodes,
    simulatedBytes,
    fluidCells,
    fluidParticles,
    unmeasured,
    unsolved,
  };
}
